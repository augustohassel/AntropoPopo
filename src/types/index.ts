// ─────────────────────────────────────────────────────────────
// Tipos de dominio de AntropoPopo
// ─────────────────────────────────────────────────────────────

export type Sex = 'M' | 'F';

/** Modo de uso de la app en este dispositivo */
export type AppMode = 'nutri' | 'patient';

/** Rol seleccionado al autenticarse con Google */
export type UserRole = 'professional' | 'patient';

/** Método de estimación de % graso que ve el paciente */
export type FatMethod = 'DW' | 'WITHERS';

export type VariableGroup = 'basic' | 'diameter' | 'girth' | 'skinfold';

export type VariableKey =
  | 'weight'
  | 'height'
  | 'humerus'
  | 'femur'
  | 'armRelaxed'
  | 'armFlexed'
  | 'waist'
  | 'hip'
  | 'calfGirth'
  | 'triceps'
  | 'subscapular'
  | 'biceps'
  | 'iliacCrest'
  | 'supraspinale'
  | 'abdominal'
  | 'thigh'
  | 'calf';

export interface VariableDef {
  key: VariableKey;
  label: string;
  group: VariableGroup;
  unit: 'kg' | 'cm' | 'mm';
  /** Rango válido; evita errores de unidad como cargar la talla en metros */
  min: number;
  max: number;
  /** Diferencia relativa máxima entre 2 tomas antes de pedir una 3ra (ISAK) */
  tolerance: number;
  hint?: string;
}

export type Takes = Partial<Record<VariableKey, number[]>>;
export type Finals = Partial<Record<VariableKey, number>>;

export interface ProfessionalProfile {
  name: string;
  license?: string;
  phone?: string;
  email?: string;
  updatedAt?: number;
}

export interface Patient {
  /** UUID generado en el dispositivo del nutricionista; se conserva al compartir */
  id: string;
  name: string;
  /** Correo electrónico normalizado en minúsculas para acceso del paciente con Google */
  email?: string;
  sex: Sex;
  /** YYYY-MM-DD */
  birthDate: string;
  isAthlete: boolean;
  primaryFatMethod: FatMethod;
  /** PIN para cifrar los links compartidos (lado nutri) o recordado (lado paciente) */
  pin: string;
  /** Nota clínica privada de la ficha (solo visible para el profesional) */
  notes?: string;
  /** Nota o pauta general visible para el paciente en todos los canales */
  sharedNotes?: string;
  /** Sólo en modo paciente: quién lo midió */
  professional?: ProfessionalProfile;
  createdAt: number;
  updatedAt: number;
}

export interface Measurement {
  id: string;
  patientId: string;
  /** YYYY-MM-DD */
  date: string;
  protocol: 'ISAK_L1';
  /** Tomas crudas (sólo existen del lado del nutricionista) */
  takes?: Takes;
  /** Valor final por variable (media de 2 / mediana de 3) */
  finals: Finals;
  /** Nota o devolución de la consulta visible para el paciente */
  notes?: string;
  /** Nota clínica privada de la consulta (solo visible para el profesional) */
  privateNotes?: string;
  formulaVersion: number;
  createdAt: number;
  updatedAt: number;
}

export interface FatResult {
  method: FatMethod;
  density: number;
  fatPct: number;
  fatKg: number;
  leanKg: number;
  /** Fat Mass Index kg/m² */
  fmi: number;
  /** Fat-Free Mass Index kg/m² */
  ffmi: number;
}

export interface Somatotype {
  endo: number;
  meso: number;
  ecto: number;
  /** X = ecto − endo */
  x: number;
  /** Y = 2·meso − (endo + ecto) */
  y: number;
  hwr: number;
  category: string;
}

export interface SkinfoldDistribution {
  trunkMm: number;
  extremityMm: number;
  totalMm: number;
  trunkPct: number;
  extremityPct: number;
}

export interface MeasurementResults {
  ageYears: number;
  weight?: number;
  height?: number;
  bmi?: number;
  waistHipRatio?: number;
  /** Índice Cintura / Estatura (WHtR) */
  waistHeightRatio?: number;
  sum6?: number;
  sum7?: number;
  /** Sumatoria completa de los 8 pliegues ISAK Nivel 1 */
  sum8?: number;
  sum4DW?: number;
  /** Distribución de pliegues entre tronco y extremidades */
  skinfoldDistribution?: SkinfoldDistribution;
  dw?: FatResult;
  withers?: FatResult;
  primaryFat?: FatResult;
  /** Área muscular de brazo (cm²) */
  armMuscleArea?: number;
  correctedArm?: number;
  correctedCalf?: number;
  somatotype?: Somatotype;
  warnings: string[];
}

export interface BackupData {
  app: 'AntropoPopo';
  version: 1;
  exportedAt: string;
  professional?: ProfessionalProfile;
  patients: Patient[];
  measurements: Measurement[];
}

export interface SharedReportPayload {
  patient: Patient;
  professional?: ProfessionalProfile;
  measurements: Measurement[];
  exportedAt: string;
}

/** Medición sanitizada para vistas del paciente (sin tomas crudas `takes` ni notas privadas `privateNotes`) */
export type SanitizedMeasurement = Omit<Measurement, 'takes' | 'privateNotes'>;

/** Proyección sanitizada de solo lectura almacenada en /patientReports/{nutritionistUid}_{patientId} */
export interface PatientReportProjection {
  /** ID determinístico: `${nutritionistUid}_${patientId}` */
  id: string;
  nutritionistUid: string;
  patientId: string;
  /** Correo electrónico del paciente normalizado en minúsculas */
  patientEmail: string;
  patient: {
    id: string;
    name: string;
    sex: Sex;
    birthDate: string;
    isAthlete: boolean;
    primaryFatMethod: FatMethod;
    /** Pautas o notas generales visibles para el paciente */
    sharedNotes?: string;
  };
  professional?: ProfessionalProfile;
  /** Mediciones sanitizadas sin tomas crudas (`takes`) ni notas privadas (`privateNotes`) */
  measurements: SanitizedMeasurement[];
  updatedAt: number;
}

