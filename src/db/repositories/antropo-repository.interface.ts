import { Measurement, Patient, PatientReportProjection, ProfessionalProfile } from '../../types';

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
 * Construye una proyección sanitizada (sin `pin` ni tomas crudas `takes`)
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

  const sanitizedMeasurements: Array<Omit<Measurement, 'takes'>> = measurements
    .filter((m) => m.patientId === patient.id)
    .map((m) => ({
      id: m.id,
      patientId: m.patientId,
      date: m.date,
      protocol: m.protocol,
      finals: m.finals,
      ...(m.notes !== undefined ? { notes: m.notes } : {}),
      formulaVersion: m.formulaVersion,
      createdAt: m.createdAt,
      updatedAt: m.updatedAt,
    }));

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
    patient: {
      id: patient.id,
      name: patient.name,
      sex: patient.sex,
      birthDate: patient.birthDate,
      isAthlete: patient.isAthlete,
      primaryFatMethod: patient.primaryFatMethod,
    },
    ...(sanitizedProfessional ? { professional: sanitizedProfessional } : {}),
    measurements: sanitizedMeasurements,
    updatedAt: Date.now(),
  };
}
