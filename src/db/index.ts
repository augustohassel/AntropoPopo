import Dexie, { Table } from 'dexie';
import { BackupData, Measurement, Patient, ProfessionalProfile } from '../types';
import {
  IAntropoRepository,
  IPatientReportRepository,
  isValidEmail,
  normalizePatientEmail,
} from './repositories/antropo-repository.interface';
import { DexieAntropoRepository } from './repositories/dexie-antropo-repository';

export interface SettingEntry {
  key: string;
  value: unknown;
}

export class AntropoPopoDatabase extends Dexie {
  patients!: Table<Patient, string>;
  measurements!: Table<Measurement, string>;
  settings!: Table<SettingEntry, string>;

  constructor() {
    super('AntropoPopoDB');
    this.version(1).stores({
      patients: 'id, name, createdAt',
      measurements: 'id, patientId, date, createdAt',
      settings: 'key',
    });
  }
}

export const db = new AntropoPopoDatabase();

export const INITIALIZED_KEY = 'antropopopo_has_initialized_v1';
export const PROFESSIONAL_KEY = 'professional_profile';
export const APP_MODE_KEY = 'app_mode';

const localRepository = new DexieAntropoRepository(db);
let activeCloudRepo: IAntropoRepository | null = null;
let activeReportRepo: IPatientReportRepository | null = null;

export function getLocalAntropoRepository(): IAntropoRepository {
  return localRepository;
}

export function setActiveCloudRepositories(
  cloudRepo: IAntropoRepository | null,
  reportRepo: IPatientReportRepository | null
): void {
  activeCloudRepo = cloudRepo;
  activeReportRepo = reportRepo;
}

export function getActiveCloudRepository(): IAntropoRepository | null {
  return activeCloudRepo;
}

export function getActivePatientReportRepository(): IPatientReportRepository | null {
  return activeReportRepo;
}

/**
 * Sincroniza la proyección `/patientReports/{uid}_{patientId}` para un paciente puntual.
 * Si el paciente no tiene email válido, elimina la proyección (revoca acceso).
 */
export async function syncPatientReportForPatientId(patientId: string): Promise<void> {
  if (!activeReportRepo) return;
  const patient = await db.patients.get(patientId);
  if (!patient) {
    await activeReportRepo.deleteReport(patientId);
    return;
  }
  const [measurements, professional] = await Promise.all([
    db.measurements.where('patientId').equals(patientId).toArray(),
    getProfessionalProfile(),
  ]);
  await activeReportRepo.upsertReport(patient, measurements, professional);
}

async function runCloudTaskSafely(task: () => Promise<void>): Promise<void> {
  try {
    await task();
  } catch {
    // Los errores de nube ya son notificados vía callback del repositorio sin bloquear el guardado local
  }
}

/**
 * Aplica actualizaciones remotas recibidas por `onSnapshot` hacia Dexie sin disparar escrituras a Firestore.
 */
export async function applyRemoteProfileToLocal(
  profile: ProfessionalProfile | null
): Promise<void> {
  if (!profile) return;
  await localRepository.saveProfile(profile);
}

export async function applyRemotePatientsToLocal(remotePatients: Patient[]): Promise<void> {
  await db.transaction('rw', db.patients, async () => {
    const remoteIds = new Set(remotePatients.map((p) => p.id));
    const localPatients = await db.patients.toArray();
    const toDelete = localPatients.filter((p) => !remoteIds.has(p.id)).map((p) => p.id);
    if (toDelete.length > 0) {
      await db.patients.bulkDelete(toDelete);
    }
    if (remotePatients.length > 0) {
      await db.patients.bulkPut(remotePatients);
    }
  });
}

export async function applyRemoteMeasurementsToLocal(
  remoteMeasurements: Measurement[]
): Promise<void> {
  await db.transaction('rw', db.measurements, async () => {
    const remoteIds = new Set(remoteMeasurements.map((m) => m.id));
    const localMeasurements = await db.measurements.toArray();
    const toDelete = localMeasurements.filter((m) => !remoteIds.has(m.id)).map((m) => m.id);
    if (toDelete.length > 0) {
      await db.measurements.bulkDelete(toDelete);
    }
    if (remoteMeasurements.length > 0) {
      await db.measurements.bulkPut(remoteMeasurements);
    }
  });
}

/**
 * Solicita almacenamiento persistente al navegador para prevenir desalojo
 */
export async function requestPersistentStorage(): Promise<boolean> {
  if (typeof navigator !== 'undefined' && navigator.storage && navigator.storage.persist) {
    return await navigator.storage.persist();
  }
  return false;
}

/**
 * Inicializa la base de datos y limpia posibles datos semilla heredados
 */
export async function initializeDatabase(): Promise<void> {
  requestPersistentStorage().catch(() => {});

  const profRow = await db.settings.get(PROFESSIONAL_KEY);
  const profVal = profRow?.value as ProfessionalProfile | undefined;
  if (
    profVal?.name === 'Francis Holway' &&
    profVal?.email === 'fholway@hotmail.com'
  ) {
    await db.settings.delete(PROFESSIONAL_KEY);
  }

  const samplePatient = await db.patients.get('patient-augusto-sample');
  if (samplePatient?.professional) {
    const { professional: _removed, ...rest } = samplePatient;
    await db.patients.put(rest);
  }
}

/**
 * Obtiene el perfil del profesional (o null si aún no fue configurado)
 */
export async function getProfessionalProfile(): Promise<ProfessionalProfile | null> {
  return await localRepository.getProfile();
}

/**
 * Guarda el perfil del profesional en Dexie y, si hay sesión cloud, en Firestore + proyecciones
 */
export async function saveProfessionalProfile(
  profile: ProfessionalProfile,
  options?: { skipCloudSync?: boolean }
): Promise<ProfessionalProfile> {
  const saved = await localRepository.saveProfile({
    ...profile,
    updatedAt: Date.now(),
  });

  if (!options?.skipCloudSync && activeCloudRepo) {
    const cloud = activeCloudRepo;
    void runCloudTaskSafely(async () => {
      await cloud.saveProfile(saved);
      if (activeReportRepo) {
        const patients = await db.patients.toArray();
        for (const p of patients) {
          if (p.email && isValidEmail(p.email)) {
            await syncPatientReportForPatientId(p.id);
          }
        }
      }
    });
  }

  return saved;
}

/**
 * Crea o actualiza un paciente en Dexie y sincroniza Firestore + `/patientReports/{uid}_{patientId}`
 */
export async function savePatientToDb(
  patient: Patient,
  options?: { skipCloudSync?: boolean }
): Promise<Patient> {
  const normalized: Patient = {
    ...patient,
    email: normalizePatientEmail(patient.email),
    updatedAt: Date.now(),
  };

  const saved = await localRepository.savePatient(normalized);

  if (!options?.skipCloudSync && activeCloudRepo) {
    const cloud = activeCloudRepo;
    void runCloudTaskSafely(async () => {
      await cloud.savePatient(saved);
      await syncPatientReportForPatientId(saved.id);
    });
  }

  return saved;
}

/**
 * Elimina un paciente y todas sus mediciones en cascada (Dexie + `/users/{uid}` + `/patientReports/{uid}_{patientId}`)
 */
export async function deletePatientFromDb(
  patientId: string,
  options?: { skipCloudSync?: boolean }
): Promise<void> {
  await localRepository.deletePatient(patientId);

  if (!options?.skipCloudSync) {
    const cloud = activeCloudRepo;
    const reports = activeReportRepo;
    void runCloudTaskSafely(async () => {
      if (cloud) {
        await cloud.deletePatient(patientId);
      }
      if (reports) {
        await reports.deleteReport(patientId);
      }
    });
  }
}

/**
 * Crea o actualiza una medición en Dexie y sincroniza Firestore + proyección del paciente si tiene email
 */
export async function saveMeasurementToDb(
  measurement: Measurement,
  options?: { skipCloudSync?: boolean }
): Promise<Measurement> {
  const canonical: Measurement = {
    ...measurement,
    updatedAt: Date.now(),
  };
  const saved = await localRepository.saveMeasurement(canonical);

  if (!options?.skipCloudSync && activeCloudRepo) {
    const cloud = activeCloudRepo;
    void runCloudTaskSafely(async () => {
      await cloud.saveMeasurement(saved);
      await syncPatientReportForPatientId(saved.patientId);
    });
  }

  return saved;
}

/**
 * Elimina una medición en Dexie y sincroniza Firestore + proyección del paciente
 */
export async function deleteMeasurementFromDb(
  measurementId: string,
  options?: { skipCloudSync?: boolean }
): Promise<void> {
  const existing = await db.measurements.get(measurementId);
  await localRepository.deleteMeasurement(measurementId);

  if (!options?.skipCloudSync && activeCloudRepo) {
    const cloud = activeCloudRepo;
    void runCloudTaskSafely(async () => {
      await cloud.deleteMeasurement(measurementId);
      if (existing?.patientId) {
        await syncPatientReportForPatientId(existing.patientId);
      }
    });
  }
}

/**
 * Exporta todos los datos a JSON
 */
export async function exportBackup(): Promise<string> {
  const patients = await db.patients.toArray();
  const measurements = await db.measurements.toArray();
  const professional = (await getProfessionalProfile()) ?? undefined;

  const backup: BackupData = {
    app: 'AntropoPopo',
    version: 1,
    exportedAt: new Date().toISOString(),
    professional,
    patients,
    measurements,
  };

  return JSON.stringify(backup, null, 2);
}

/**
 * Exporta el historial de mediciones a CSV compatible con Excel
 */
export async function exportMeasurementsCSV(): Promise<string> {
  const patients = await db.patients.toArray();
  const measurements = await db.measurements.toArray();

  const patientMap = new Map(patients.map((p) => [p.id, p]));

  const headers = [
    'Paciente',
    'Sexo',
    'Fecha de Nacimiento',
    'Fecha de Medición',
    'Peso (kg)',
    'Talla (cm)',
    'Humeral (cm)',
    'Femoral (cm)',
    'Brazo Relajado (cm)',
    'Brazo Flexionado (cm)',
    'Cintura (cm)',
    'Cadera (cm)',
    'Pantorrilla (cm)',
    'Tríceps (mm)',
    'Subescapular (mm)',
    'Bíceps (mm)',
    'Cresta Ilíaca (mm)',
    'Supraespinal (mm)',
    'Abdominal (mm)',
    'Muslo Medial (mm)',
    'Pantorrilla (mm)',
    'Notas',
    'Email',
  ];

  const rows = measurements.map((m) => {
    const p = patientMap.get(m.patientId);
    const f = m.finals;
    return [
      `"${p?.name || ''}"`,
      p?.sex || '',
      p?.birthDate || '',
      m.date || '',
      f.weight ?? '',
      f.height ?? '',
      f.humerus ?? '',
      f.femur ?? '',
      f.armRelaxed ?? '',
      f.armFlexed ?? '',
      f.waist ?? '',
      f.hip ?? '',
      f.calfGirth ?? '',
      f.triceps ?? '',
      f.subscapular ?? '',
      f.biceps ?? '',
      f.iliacCrest ?? '',
      f.supraspinale ?? '',
      f.abdominal ?? '',
      f.thigh ?? '',
      f.calf ?? '',
      `"${(m.notes || '').replace(/"/g, '""')}"`,
      `"${p?.email || ''}"`,
    ].join(',');
  });

  return [headers.join(','), ...rows].join('\n');
}

/**
 * Importa en lote pacientes y mediciones en una transacción atómica y sincroniza en la nube
 */
export async function importMeasurementsBatch(
  newPatients: Patient[],
  newMeasurements: Measurement[]
): Promise<void> {
  const normalizedPatients = newPatients.map((p) => ({
    ...p,
    email: normalizePatientEmail(p.email),
  }));

  await db.transaction('rw', db.patients, db.measurements, async () => {
    if (normalizedPatients.length > 0) {
      await db.patients.bulkPut(normalizedPatients);
    }
    if (newMeasurements.length > 0) {
      await db.measurements.bulkPut(newMeasurements);
    }
  });

  if (activeCloudRepo) {
    const cloud = activeCloudRepo;
    void runCloudTaskSafely(async () => {
      if (normalizedPatients.length > 0) {
        await cloud.bulkSavePatients(normalizedPatients);
      }
      if (newMeasurements.length > 0) {
        await cloud.bulkSaveMeasurements(newMeasurements);
      }
      const affectedIds = new Set<string>([
        ...normalizedPatients.map((p) => p.id),
        ...newMeasurements.map((m) => m.patientId),
      ]);
      for (const pid of affectedIds) {
        await syncPatientReportForPatientId(pid);
      }
    });
  }
}

/**
 * Importa un backup JSON y, si hay sesión cloud, sincroniza en Firestore
 */
export async function importBackup(
  jsonString: string
): Promise<{ success: boolean; message: string }> {
  try {
    const data: BackupData = JSON.parse(jsonString);
    if (!data.patients || !data.measurements) {
      throw new Error('Formato de backup inválido.');
    }

    const normalizedPatients = data.patients.map((p) => ({
      ...p,
      email: normalizePatientEmail(p.email),
    }));

    await db.transaction('rw', db.patients, db.measurements, db.settings, async () => {
      await db.patients.clear();
      await db.measurements.clear();
      await db.patients.bulkAdd(normalizedPatients);
      await db.measurements.bulkAdd(data.measurements);
      if (data.professional) {
        await db.settings.put({
          key: PROFESSIONAL_KEY,
          value: { ...data.professional, updatedAt: Date.now() },
        });
      }
    });

    if (typeof window !== 'undefined') {
      localStorage.setItem(INITIALIZED_KEY, 'true');
    }

    if (activeCloudRepo) {
      const cloud = activeCloudRepo;
      void runCloudTaskSafely(async () => {
        if (data.professional) {
          await cloud.saveProfile({ ...data.professional, updatedAt: Date.now() });
        }
        if (normalizedPatients.length > 0) {
          await cloud.bulkSavePatients(normalizedPatients);
        }
        if (data.measurements.length > 0) {
          await cloud.bulkSaveMeasurements(data.measurements);
        }
        for (const p of normalizedPatients) {
          if (p.email && isValidEmail(p.email)) {
            await syncPatientReportForPatientId(p.id);
          }
        }
      });
    }

    return {
      success: true,
      message: `Se importaron ${normalizedPatients.length} pacientes y ${data.measurements.length} mediciones.`,
    };
  } catch (err) {
    return {
      success: false,
      message: (err as Error).message || 'Error al procesar el archivo.',
    };
  }
}

/**
 * Restablece la base de datos local (no borra la nube para prevenir pérdida accidental en otros dispositivos)
 */
export async function resetDatabase(): Promise<void> {
  await localRepository.clearAll();
  if (typeof window !== 'undefined') {
    localStorage.removeItem(INITIALIZED_KEY);
  }
  await initializeDatabase();
}
