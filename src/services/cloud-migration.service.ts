import { Measurement, Patient, ProfessionalProfile } from '../types';
import {
  IAntropoRepository,
  IPatientReportRepository,
  isValidEmail,
  normalizePatientEmail,
} from '../db/repositories/antropo-repository.interface';
import { normalizeNote, normalizePatientNotes } from '../utils/notes';

export interface CloudMigrationResult {
  profileSynced: boolean;
  patientsUploaded: number;
  measurementsUploaded: number;
  reportsSynced: number;
  reportsRevoked: number;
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
 * También sincroniza o revoca automáticamente las proyecciones `/patientReports`.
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
  const remoteHadEmailById = new Set<string>();

  for (const rp of remoteSnapshot.patients) {
    const normalized: Patient = {
      ...rp,
      email: normalizePatientEmail(rp.email),
    };
    mergedPatientsById.set(normalized.id, normalized);
    remoteIdByFingerprint.set(buildPatientFingerprint(normalized), normalized.id);
    if (normalized.email && isValidEmail(normalized.email)) {
      remoteHadEmailById.add(normalized.id);
    }
  }

  const patientsToUpload: Patient[] = [];
  const patientIdRemap = new Map<string, string>();
  const revokedEmailPatientIds = new Set<string>();

  for (const lpRaw of localSnapshot.patients) {
    const lp: Patient = {
      ...lpRaw,
      email: normalizePatientEmail(lpRaw.email),
    };
    const existingById = mergedPatientsById.get(lp.id);
    if (existingById) {
      if ((lp.updatedAt ?? 0) > (existingById.updatedAt ?? 0)) {
        // Respetar explícitamente la remoción de email y notas si local es más reciente
        const merged: Patient = normalizePatientNotes({
          ...existingById,
          ...lp,
          email: lp.email,
          notes: lp.notes,
          sharedNotes: lp.sharedNotes,
        });
        mergedPatientsById.set(lp.id, merged);
        patientsToUpload.push(merged);
        if (remoteHadEmailById.has(lp.id) && !merged.email) {
          revokedEmailPatientIds.add(lp.id);
        }
      }
      continue;
    }

    const fp = buildPatientFingerprint(lp);
    const matchingRemoteId = remoteIdByFingerprint.get(fp);
    if (matchingRemoteId) {
      patientIdRemap.set(lp.id, matchingRemoteId);
      const existingRemote = mergedPatientsById.get(matchingRemoteId)!;
      const localNotes = normalizeNote(lp.notes);
      const localSharedNotes = normalizeNote(lp.sharedNotes);
      const shouldEnrichEmail = !existingRemote.email && Boolean(lp.email);
      const shouldEnrichNotes = !normalizeNote(existingRemote.notes) && localNotes !== undefined;
      const shouldEnrichSharedNotes =
        !normalizeNote(existingRemote.sharedNotes) && localSharedNotes !== undefined;

      if (shouldEnrichEmail || shouldEnrichNotes || shouldEnrichSharedNotes) {
        const enriched: Patient = normalizePatientNotes({
          ...existingRemote,
          ...(shouldEnrichEmail ? { email: lp.email } : {}),
          ...(shouldEnrichNotes ? { notes: localNotes } : {}),
          ...(shouldEnrichSharedNotes ? { sharedNotes: localSharedNotes } : {}),
          updatedAt: Math.max(existingRemote.updatedAt ?? 0, lp.updatedAt ?? Date.now()),
        });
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
  const obsoleteLocalMeasurementIds: string[] = [];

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
      obsoleteLocalMeasurementIds.push(lmRaw.id);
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

  // 4. Actualizar espejo local Dexie y limpiar IDs huérfanos/duplicados tras remapeo
  for (const obsoleteMeasId of obsoleteLocalMeasurementIds) {
    await localRepo.deleteMeasurement(obsoleteMeasId);
  }
  for (const obsoletePatientId of patientIdRemap.keys()) {
    await localRepo.deletePatient(obsoletePatientId);
  }
  if (finalProfile) {
    await localRepo.saveProfile(finalProfile);
  }
  if (finalPatients.length > 0) {
    await localRepo.bulkSavePatients(finalPatients);
  }
  if (finalMeasurements.length > 0) {
    await localRepo.bulkSaveMeasurements(finalMeasurements);
  }

  // 5. Sincronizar o revocar proyecciones /patientReports
  let reportsSynced = 0;
  let reportsRevoked = 0;
  if (reportRepo) {
    for (const patient of finalPatients) {
      if (patient.email && isValidEmail(patient.email)) {
        const patientMeas = finalMeasurements.filter((m) => m.patientId === patient.id);
        await reportRepo.upsertReport(patient, patientMeas, finalProfile);
        reportsSynced += 1;
      } else if (revokedEmailPatientIds.has(patient.id)) {
        await reportRepo.deleteReport(patient.id);
        reportsRevoked += 1;
      }
    }
  }

  return {
    profileSynced,
    patientsUploaded: patientsToUpload.length,
    measurementsUploaded: measurementsToUpload.length,
    reportsSynced,
    reportsRevoked,
    totalPatients: finalPatients.length,
    totalMeasurements: finalMeasurements.length,
  };
}
