import { Measurement, Patient, ProfessionalProfile } from '../../types';
import { AntropoPopoDatabase, PROFESSIONAL_KEY } from '../index';
import {
  AntropoRepositorySnapshot,
  IAntropoRepository,
  normalizePatientEmail,
} from './antropo-repository.interface';

export class DexieAntropoRepository implements IAntropoRepository {
  readonly mode = 'local' as const;

  constructor(private readonly database: AntropoPopoDatabase) {}

  async getProfile(): Promise<ProfessionalProfile | null> {
    const row = await this.database.settings.get(PROFESSIONAL_KEY);
    const val = row?.value as ProfessionalProfile | undefined;
    if (!val || !val.name?.trim()) {
      return null;
    }
    return val;
  }

  async saveProfile(profile: ProfessionalProfile): Promise<ProfessionalProfile> {
    const canonical: ProfessionalProfile = {
      ...profile,
      name: profile.name.trim(),
      updatedAt: profile.updatedAt ?? Date.now(),
    };
    await this.database.settings.put({
      key: PROFESSIONAL_KEY,
      value: canonical,
    });
    return canonical;
  }

  async getPatients(): Promise<Patient[]> {
    return await this.database.patients.toArray();
  }

  async savePatient(patient: Patient): Promise<Patient> {
    const canonical: Patient = {
      ...patient,
      email: normalizePatientEmail(patient.email),
      updatedAt: patient.updatedAt ?? Date.now(),
    };
    await this.database.patients.put(canonical);
    return canonical;
  }

  async bulkSavePatients(patients: Patient[]): Promise<void> {
    if (patients.length === 0) return;
    const normalized = patients.map((p) => ({
      ...p,
      email: normalizePatientEmail(p.email),
    }));
    await this.database.patients.bulkPut(normalized);
  }

  async deletePatient(patientId: string): Promise<void> {
    await this.database.transaction(
      'rw',
      this.database.patients,
      this.database.measurements,
      async () => {
        await this.database.measurements.where('patientId').equals(patientId).delete();
        await this.database.patients.delete(patientId);
      }
    );
  }

  async getMeasurements(): Promise<Measurement[]> {
    return await this.database.measurements.toArray();
  }

  async saveMeasurement(measurement: Measurement): Promise<Measurement> {
    const canonical: Measurement = {
      ...measurement,
      updatedAt: measurement.updatedAt ?? Date.now(),
    };
    await this.database.measurements.put(canonical);
    return canonical;
  }

  async bulkSaveMeasurements(measurements: Measurement[]): Promise<void> {
    if (measurements.length === 0) return;
    await this.database.measurements.bulkPut(measurements);
  }

  async deleteMeasurement(measurementId: string): Promise<void> {
    await this.database.measurements.delete(measurementId);
  }

  async getSnapshot(): Promise<AntropoRepositorySnapshot> {
    const [profile, patients, measurements] = await Promise.all([
      this.getProfile(),
      this.getPatients(),
      this.getMeasurements(),
    ]);
    return { profile, patients, measurements };
  }

  async clearAll(): Promise<void> {
    await this.database.transaction(
      'rw',
      this.database.patients,
      this.database.measurements,
      this.database.settings,
      async () => {
        await this.database.patients.clear();
        await this.database.measurements.clear();
        await this.database.settings.clear();
      }
    );
  }
}
