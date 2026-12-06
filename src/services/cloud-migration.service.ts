import { Measurement, Patient, ProfessionalProfile } from '../types';
import {
  IAntropoRepository,
  IPatientReportRepository,
  isValidEmail,
  normalizePatientEmail,
} from '../db/repositories/antropo-repository.interface';

export interface CloudMigrationResult {
  profileSynced: boolean;
  patientsUploaded: number;
  measurementsUploaded: number;
  reportsSynced: number;
  totalPatients: number;
  totalMeasurements: number;
}

export function buildPatientFingerprint(patient: Patient): string {
  return [
    patient.name.trim().toLowerCase(),
    patient.birthDate.trim(),
    patient.sex,
  ].join('|');
}

export function buildMeasurementFingerprint(measurement: Measurement): string {
  const sortedFinals = Object.keys(measurement.finals)
    .sort()
    .map((k) => `${k}:${measurement.finals[k as keyof typeof measurement.finals] ?? ''}`)
    .join(',');
  return [measurement.patientId, measurement.date, sortedFinals].join('|');
}

/**
 * Ejecuta una migración aditiva e idempotente entre los datos locales (Dexie)
 * y Cloud Firestore para el profesional autenticado, sin perder ni duplicar datos.
 * También sincroniza automáticamente las proyecciones `/patientReports` para pacientes con email.
 */
export async function migrateAndSyncLocalDataToCloud(
  localRepo: IAntropoRepository,
  cloudRepo: IAntropoRepository,
  reportRepo?: IPatientReportRepository
): Promise<CloudMigrationResult> {
  const [localSnapshot, remoteSnapshot] = await Promise.all([
    localRepo.getSnapshot(),
    cloudRepo.getSnapshot(),
  ]);

  // 1. Fusión de Perfil Profesional (respeta la marca temporal más reciente)
  let finalProfile: ProfessionalProfile | null = null;
  let profileSynced = false;

  if (!remoteSnapshot.profile && localSnapshot.profile) {
    finalProfile = {
      ...localSnapshot.profile,
      updatedAt: localSnapshot.profile.updatedAt ?? Date.now(),
    };
    profileSynced = true;
  } else if (remoteSnapshot.profile && !localSnapshot.profile) {
    finalProfile = remoteSnapshot.profile;
  } else if (remoteSnapshot.profile && localSnapshot.profile) {
    const localUpdated = localSnapshot.profile.updatedAt ?? 0;
    const remoteUpdated = remoteSnapshot.profile.updatedAt ?? 0;
    if (localUpdated > remoteUpdated) {
      finalProfile = localSnapshot.profile;
      profileSynced = true;
    } else {
      finalProfile = remoteSnapshot.profile;
    }
  }

  if (profileSynced && finalProfile) {
    await cloudRepo.saveProfile(finalProfile);
  }

  // 2. Fusión aditiva de Pacientes (por ID y luego por huella demográfica)
  const mergedPatientsById = new Map<string, Patient>();
  const remoteIdByFingerprint = new Map<string, string>();
  for (const rp of remoteSnapshot.patients) {
    const normalized: Patient = {
      ...rp,
      email: normalizePatientEmail(rp.email),
    };
    mergedPatientsById.set(normalized.id, normalized);
    remoteIdByFingerprint.set(buildPatientFingerprint(normalized), normalized.id);
  }

  const patientsToUpload: Patient[] = [];
  const patientIdRemap = new Map<string, string>();

  for (const lpRaw of localSnapshot.patients) {
    const lp: Patient = {
      ...lpRaw,
      email: normalizePatientEmail(lpRaw.email),
    };
    const existingById = mergedPatientsById.get(lp.id);
    if (existingById) {
      if ((lp.updatedAt ?? 0) > (existingById.updatedAt ?? 0)) {
        const merged: Patient = {
          ...existingById,
          ...lp,
          email: lp.email ?? existingById.email,
        };
        mergedPatientsById.set(lp.id, merged);
        patientsToUpload.push(merged);
      }
      continue;
    }

    const fp = buildPatientFingerprint(lp);
    const matchingRemoteId = remoteIdByFingerprint.get(fp);
    if (matchingRemoteId) {
      patientIdRemap.set(lp.id, matchingRemoteId);
      const existingRemote = mergedPatientsById.get(matchingRemoteId)!;
      if (!existingRemote.email && lp.email) {
        const enriched: Patient = {
          ...existingRemote,
          email: lp.email,
          updatedAt: Math.max(existingRemote.updatedAt ?? 0, lp.updatedAt ?? Date.now()),
        };
        mergedPatientsById.set(matchingRemoteId, enriched);
        patientsToUpload.push(enriched);
      }
      continue;
    }

    mergedPatientsById.set(lp.id, lp);
    remoteIdByFingerprint.set(fp, lp.id);
    patientsToUpload.push(lp);
  }

  if (patientsToUpload.length > 0) {
    await cloudRepo.bulkSavePatients(patientsToUpload);
  }

  const finalPatients = Array.from(mergedPatientsById.values());

  // 3. Fusión aditiva de Mediciones (respetando IDs remapeados y huellas)
  const mergedMeasById = new Map<string, Measurement>();
  const seenMeasFingerprints = new Set<string>();

  for (const rm of remoteSnapshot.measurements) {
    mergedMeasById.set(rm.id, rm);
    seenMeasFingerprints.add(buildMeasurementFingerprint(rm));
  }

  const measurementsToUpload: Measurement[] = [];
  for (const lmRaw of localSnapshot.measurements) {
    const mappedPatientId = patientIdRemap.get(lmRaw.patientId) ?? lmRaw.patientId;
    const lm: Measurement =
      mappedPatientId === lmRaw.patientId
        ? lmRaw
        : { ...lmRaw, patientId: mappedPatientId };

    const existingById = mergedMeasById.get(lm.id);
    if (existingById) {
      if ((lm.updatedAt ?? 0) > (existingById.updatedAt ?? 0)) {
        mergedMeasById.set(lm.id, lm);
        measurementsToUpload.push(lm);
      }
      continue;
    }

    const fp = buildMeasurementFingerprint(lm);
    if (seenMeasFingerprints.has(fp)) {
      continue;
    }

    seenMeasFingerprints.add(fp);
    mergedMeasById.set(lm.id, lm);
    measurementsToUpload.push(lm);
  }

  if (measurementsToUpload.length > 0) {
    await cloudRepo.bulkSaveMeasurements(measurementsToUpload);
  }

  const finalMeasurements = Array.from(mergedMeasById.values());

  // 4. Actualizar espejo local Dexie con el estado unificado
  if (finalProfile) {
    await localRepo.saveProfile(finalProfile);
  }
  if (finalPatients.length > 0) {
    await localRepo.bulkSavePatients(finalPatients);
  }
  if (finalMeasurements.length > 0) {
    await localRepo.bulkSaveMeasurements(finalMeasurements);
  }

  // 5. Sincronizar proyecciones /patientReports para pacientes con email válido
  let reportsSynced = 0;
  if (reportRepo) {
    for (const patient of finalPatients) {
      if (patient.email && isValidEmail(patient.email)) {
        const patientMeas = finalMeasurements.filter((m) => m.patientId === patient.id);
        await reportRepo.upsertReport(patient, patientMeas, finalProfile);
        reportsSynced += 1;
      }
    }
  }

  return {
    profileSynced,
    patientsUploaded: patientsToUpload.length,
    measurementsUploaded: measurementsToUpload.length,
    reportsSynced,
    totalPatients: finalPatients.length,
    totalMeasurements: finalMeasurements.length,
  };
}
