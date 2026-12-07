import {
  Measurement,
  Patient,
  PatientReportProjection,
  ProfessionalProfile,
  SanitizedMeasurement,
  SharedReportPayload,
} from '../../types';
import { normalizeNote } from '../../utils/notes';

export interface RepositoryError {
  code: string;
  message: string;
  isPermissionDenied: boolean;
}

export interface AntropoRepositorySnapshot {
  profile: ProfessionalProfile | null;
  patients: Patient[];
  measurements: Measurement[];
}

export interface CollectionDelta<T> {
  upserted: T[];
  removedIds: string[];
}

export interface AntropoRepositorySubscriptionCallbacks {
  onProfileChange?: (profile: ProfessionalProfile | null) => void;
  onPatientsDelta?: (delta: CollectionDelta<Patient>) => void;
  onMeasurementsDelta?: (delta: CollectionDelta<Measurement>) => void;
  onError?: (error: RepositoryError) => void;
}

export interface IAntropoRepository {
  readonly mode: 'local' | 'cloud';

  getProfile(): Promise<ProfessionalProfile | null>;
  saveProfile(profile: ProfessionalProfile): Promise<ProfessionalProfile>;

  getPatients(): Promise<Patient[]>;
  savePatient(patient: Patient): Promise<Patient>;
  bulkSavePatients(patients: Patient[]): Promise<void>;
  deletePatient(patientId: string): Promise<void>;

  getMeasurements(): Promise<Measurement[]>;
  saveMeasurement(measurement: Measurement): Promise<Measurement>;
  bulkSaveMeasurements(measurements: Measurement[]): Promise<void>;
  deleteMeasurement(measurementId: string): Promise<void>;

  getSnapshot(): Promise<AntropoRepositorySnapshot>;
  clearAll(): Promise<void>;

  subscribe?(callbacks: AntropoRepositorySubscriptionCallbacks): () => void;
}

export interface IPatientReportRepository {
  upsertReport(
    patient: Patient,
    measurements: Measurement[],
    professional?: ProfessionalProfile | null
  ): Promise<void>;
  deleteReport(patientId: string): Promise<void>;
  getReportsForPatientEmail(email: string): Promise<PatientReportProjection[]>;
  subscribeReportsForPatientEmail(
    email: string,
    onData: (reports: PatientReportProjection[]) => void,
    onError?: (error: RepositoryError) => void
  ): () => void;
}

const BASIC_EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export function normalizePatientEmail(raw?: string | null): string | undefined {
  const cleaned = raw?.trim().toLowerCase();
  return cleaned ? cleaned : undefined;
}

export function isValidEmail(raw?: string | null): boolean {
  const cleaned = raw?.trim();
  if (!cleaned) return false;
  return BASIC_EMAIL_REGEX.test(cleaned);
}

export function buildPatientReportId(nutritionistUid: string, patientId: string): string {
  return `${nutritionistUid}_${patientId}`;
}

/**
 * Sanitiza un objeto `Measurement` eliminando estrictamente tomas crudas (`takes`)
 * y notas privadas del profesional (`privateNotes`), conservando solo `notes` no vacía.
 */
export function sanitizeMeasurementForPatientView(
  measurement: Measurement
): SanitizedMeasurement {
  const normalizedNotes = normalizeNote(measurement.notes);
  return {
    id: measurement.id,
    patientId: measurement.patientId,
    date: measurement.date,
    protocol: measurement.protocol,
    finals: measurement.finals,
    ...(normalizedNotes !== undefined ? { notes: normalizedNotes } : {}),
    formulaVersion: measurement.formulaVersion,
    createdAt: measurement.createdAt,
    updatedAt: measurement.updatedAt,
  };
}

/**
 * Sanitiza un objeto `Patient` para la proyección `/patientReports` (sin `pin`, `email` ni `notes` privadas).
 */
export function sanitizePatientForPatientReport(
  patient: Pick<
    Patient,
    'id' | 'name' | 'sex' | 'birthDate' | 'isAthlete' | 'primaryFatMethod' | 'sharedNotes'
  >
): PatientReportProjection['patient'] {
  const normalizedSharedNotes = normalizeNote(patient.sharedNotes);
  return {
    id: patient.id,
    name: patient.name,
    sex: patient.sex,
    birthDate: patient.birthDate,
    isAthlete: patient.isAthlete,
    primaryFatMethod: patient.primaryFatMethod,
    ...(normalizedSharedNotes !== undefined ? { sharedNotes: normalizedSharedNotes } : {}),
  };
}

/**
 * Sanitiza un objeto `Patient` para canales efímeros/preview del paciente (`#import=`, `ImportModal` y *"Ver como paciente"*).
 * Excluye estrictamente `notes` privadas, `email` y vacía `pin`.
 */
export function sanitizePatientForPatientView(
  patient: Patient,
  professional?: ProfessionalProfile
): Patient {
  const normalizedSharedNotes = normalizeNote(patient.sharedNotes);
  const resolvedProfessional = professional ?? patient.professional;
  return {
    id: patient.id,
    name: patient.name,
    sex: patient.sex,
    birthDate: patient.birthDate,
    isAthlete: patient.isAthlete,
    primaryFatMethod: patient.primaryFatMethod,
    pin: '',
    ...(normalizedSharedNotes !== undefined ? { sharedNotes: normalizedSharedNotes } : {}),
    ...(resolvedProfessional ? { professional: resolvedProfessional } : {}),
    createdAt: patient.createdAt,
    updatedAt: patient.updatedAt,
  };
}

/**
 * Aplica sanitización defensiva sobre un documento leído desde `/patientReports`.
 */
export function sanitizePatientReportProjection(
  raw: PatientReportProjection
): PatientReportProjection {
  return {
    id: raw.id,
    nutritionistUid: raw.nutritionistUid,
    patientId: raw.patientId,
    patientEmail: raw.patientEmail,
    patient: sanitizePatientForPatientReport(raw.patient),
    ...(raw.professional ? { professional: raw.professional } : {}),
    measurements: (raw.measurements ?? []).map((m) =>
      sanitizeMeasurementForPatientView(m as Measurement)
    ),
    updatedAt: raw.updatedAt,
  };
}

/**
 * Construye el payload sanitizado para compartir vía enlace cifrado `#import=` (`ShareModal`).
 * Excluye `pin`, `email`, `patient.notes`, `measurement.takes` y `measurement.privateNotes`.
 */
export function buildSharedReportPayload(
  patient: Patient,
  measurements: Measurement[],
  professional?: ProfessionalProfile,
  exportedAt: string = new Date().toISOString()
): {
  patient: PatientReportProjection['patient'];
  professional?: ProfessionalProfile;
  measurements: SanitizedMeasurement[];
  exportedAt: string;
} {
  return {
    patient: sanitizePatientForPatientReport(patient),
    ...(professional ? { professional } : {}),
    measurements: measurements
      .filter((m) => m.patientId === patient.id)
      .map((m) => sanitizeMeasurementForPatientView(m)),
    exportedAt,
  };
}

/**
 * Sanitiza defensivamente un payload descifrado desde un enlace `#import=` (`ImportModal` o `sessionStorage`).
 * Garantiza que incluso enlaces legados o manipulados nunca expongan `pin`, `patient.notes`, `takes` ni `privateNotes`.
 */
export function sanitizeSharedReportPayload(
  raw: SharedReportPayload,
  now: number = Date.now()
): SharedReportPayload {
  const sanitizedPatient = sanitizePatientForPatientView(
    {
      ...raw.patient,
      createdAt: raw.patient.createdAt ?? now,
      updatedAt: raw.patient.updatedAt ?? now,
    },
    raw.professional ?? raw.patient.professional
  );

  const sanitizedMeasurements: Measurement[] = (raw.measurements ?? []).map((m) => {
    const clean = sanitizeMeasurementForPatientView({
      ...m,
      patientId: raw.patient.id,
      createdAt: m.createdAt ?? now,
      updatedAt: m.updatedAt ?? now,
    });
    return clean;
  });

  return {
    patient: sanitizedPatient,
    ...(raw.professional ? { professional: raw.professional } : {}),
    measurements: sanitizedMeasurements,
    exportedAt: raw.exportedAt,
  };
}

/**
 * Construye los datos sanitizados para el preview *"Ver como paciente"* en `App.tsx`.
 * Excluye estrictamente `pin`, `email`, `patient.notes`, `takes` y `privateNotes`.
 */
export function buildPatientPreviewData(
  patient: Patient,
  measurements: Measurement[],
  professional?: ProfessionalProfile
): {
  patient: Patient;
  measurements: SanitizedMeasurement[];
} {
  return {
    patient: sanitizePatientForPatientView(patient, professional),
    measurements: measurements
      .filter((m) => m.patientId === patient.id)
      .map((m) => sanitizeMeasurementForPatientView(m)),
  };
}

/**
 * Construye una proyección sanitizada (sin `pin`, sin `notes` privadas, sin `takes` ni `privateNotes`)
 * apta para `/patientReports/{nutritionistUid}_{patientId}`.
 * Devuelve `null` si el paciente no tiene un correo electrónico válido.
 */
export function buildPatientReportProjection(
  nutritionistUid: string,
  patient: Patient,
  measurements: Measurement[],
  professional?: ProfessionalProfile | null
): PatientReportProjection | null {
  const normalizedEmail = normalizePatientEmail(patient.email);
  if (!normalizedEmail || !isValidEmail(normalizedEmail)) {
    return null;
  }

  const sanitizedMeasurements: SanitizedMeasurement[] = measurements
    .filter((m) => m.patientId === patient.id)
    .map((m) => sanitizeMeasurementForPatientView(m));

  const sanitizedProfessional: ProfessionalProfile | undefined = professional
    ? {
        name: professional.name,
        ...(professional.license ? { license: professional.license } : {}),
        ...(professional.phone ? { phone: professional.phone } : {}),
        ...(professional.email ? { email: professional.email } : {}),
      }
    : undefined;

  return {
    id: buildPatientReportId(nutritionistUid, patient.id),
    nutritionistUid,
    patientId: patient.id,
    patientEmail: normalizedEmail,
    patient: sanitizePatientForPatientReport(patient),
    ...(sanitizedProfessional ? { professional: sanitizedProfessional } : {}),
    measurements: sanitizedMeasurements,
    updatedAt: Date.now(),
  };
}
