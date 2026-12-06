import {
  collection,
  deleteDoc,
  doc,
  Firestore,
  getDoc,
  getDocs,
  onSnapshot,
  query,
  setDoc,
  where,
  writeBatch,
  WriteBatch,
} from 'firebase/firestore';
import { Measurement, Patient, ProfessionalProfile } from '../../types';
import {
  AntropoRepositorySnapshot,
  AntropoRepositorySubscriptionCallbacks,
  IAntropoRepository,
  normalizePatientEmail,
  RepositoryError,
} from './antropo-repository.interface';

export const FIRESTORE_BATCH_LIMIT = 450;

export function sanitizeForFirestore<T>(value: T): T {
  if (value === null || value === undefined) {
    return value;
  }
  if (Array.isArray(value)) {
    return value.map((item) => sanitizeForFirestore(item)) as unknown as T;
  }
  if (typeof value === 'object') {
    const result: Record<string, unknown> = {};
    for (const [key, val] of Object.entries(value as Record<string, unknown>)) {
      if (val !== undefined) {
        result[key] = sanitizeForFirestore(val);
      }
    }
    return result as T;
  }
  return value;
}

export function normalizeFirestoreError(err: unknown): RepositoryError {
  const rawCode =
    err &&
    typeof err === 'object' &&
    'code' in err &&
    typeof (err as { code?: unknown }).code === 'string'
      ? (err as { code: string }).code
      : 'unknown';
  const rawMessage =
    err instanceof Error ? err.message : 'Error de sincronización con Cloud Firestore.';
  const isPermissionDenied =
    rawCode.includes('permission-denied') ||
    rawCode.includes('unauthenticated') ||
    rawMessage.toLowerCase().includes('permission_denied') ||
    rawMessage.toLowerCase().includes('missing or insufficient permissions');

  return {
    code: rawCode,
    message: isPermissionDenied
      ? 'Acceso denegado a la nube (403). Tus datos siguen disponibles y protegidos en este dispositivo.'
      : rawMessage,
    isPermissionDenied,
  };
}

export function chunkArray<T>(items: T[], size = FIRESTORE_BATCH_LIMIT): T[][] {
  if (size <= 0) return [items];
  const chunks: T[][] = [];
  for (let i = 0; i < items.length; i += size) {
    chunks.push(items.slice(i, i + size));
  }
  return chunks;
}

export class FirestoreAntropoRepository implements IAntropoRepository {
  readonly mode = 'cloud' as const;

  constructor(
    private readonly firestore: Firestore,
    readonly uid: string,
    private readonly onErrorCallback?: (error: RepositoryError) => void
  ) {}

  private handleError(err: unknown): never {
    const normalized = normalizeFirestoreError(err);
    this.onErrorCallback?.(normalized);
    throw err;
  }

  private userDocRef() {
    return doc(this.firestore, 'users', this.uid);
  }

  private profileDocRef() {
    return doc(this.firestore, 'users', this.uid, 'profile', 'main');
  }

  private patientsColRef() {
    return collection(this.firestore, 'users', this.uid, 'patients');
  }

  private patientDocRef(patientId: string) {
    return doc(this.firestore, 'users', this.uid, 'patients', patientId);
  }

  private measurementsColRef() {
    return collection(this.firestore, 'users', this.uid, 'measurements');
  }

  private measurementDocRef(measurementId: string) {
    return doc(this.firestore, 'users', this.uid, 'measurements', measurementId);
  }

  private mapPatientDoc(docId: string, data: Patient): Patient {
    return {
      ...data,
      id: data.id || docId,
      email: normalizePatientEmail(data.email),
    };
  }

  private mapMeasurementDoc(docId: string, data: Measurement): Measurement {
    return {
      ...data,
      id: data.id || docId,
    };
  }

  private async touchUserRootDoc(): Promise<void> {
    try {
      await setDoc(
        this.userDocRef(),
        {
          uid: this.uid,
          updatedAt: new Date().toISOString(),
        },
        { merge: true }
      );
    } catch {
      // No bloquear operaciones de subcolección si falla el metadato raíz
    }
  }

  private async commitChunkedOps(
    ops: Array<(batch: WriteBatch) => void>
  ): Promise<void> {
    const chunks = chunkArray(ops, FIRESTORE_BATCH_LIMIT);
    for (const chunk of chunks) {
      const batch = writeBatch(this.firestore);
      for (const op of chunk) {
        op(batch);
      }
      await batch.commit();
    }
  }

  async getProfile(): Promise<ProfessionalProfile | null> {
    try {
      const snap = await getDoc(this.profileDocRef());
      if (!snap.exists()) return null;
      const data = snap.data() as ProfessionalProfile;
      if (!data.name?.trim()) return null;
      return data;
    } catch (err) {
      this.handleError(err);
    }
  }

  async saveProfile(profile: ProfessionalProfile): Promise<ProfessionalProfile> {
    try {
      const canonical: ProfessionalProfile = sanitizeForFirestore({
        ...profile,
        name: profile.name.trim(),
        updatedAt: profile.updatedAt ?? Date.now(),
      });
      await this.touchUserRootDoc();
      await setDoc(this.profileDocRef(), canonical, { merge: true });
      return canonical;
    } catch (err) {
      this.handleError(err);
    }
  }

  async getPatients(): Promise<Patient[]> {
    try {
      const snap = await getDocs(this.patientsColRef());
      return snap.docs.map((d) => this.mapPatientDoc(d.id, d.data() as Patient));
    } catch (err) {
      this.handleError(err);
    }
  }

  async savePatient(patient: Patient): Promise<Patient> {
    try {
      const canonical: Patient = sanitizeForFirestore({
        ...patient,
        email: normalizePatientEmail(patient.email),
        updatedAt: patient.updatedAt ?? Date.now(),
      });
      await this.touchUserRootDoc();
      await setDoc(this.patientDocRef(canonical.id), canonical);
      return canonical;
    } catch (err) {
      this.handleError(err);
    }
  }

  async bulkSavePatients(patients: Patient[]): Promise<void> {
    if (patients.length === 0) return;
    try {
      await this.touchUserRootDoc();
      await this.commitChunkedOps(
        patients.map((patient) => (batch) => {
          const payload = sanitizeForFirestore({
            ...patient,
            email: normalizePatientEmail(patient.email),
          });
          batch.set(this.patientDocRef(patient.id), payload);
        })
      );
    } catch (err) {
      this.handleError(err);
    }
  }

  async deletePatient(patientId: string): Promise<void> {
    try {
      const measSnap = await getDocs(
        query(this.measurementsColRef(), where('patientId', '==', patientId))
      );
      const ops: Array<(batch: WriteBatch) => void> = measSnap.docs.map(
        (docSnap) => (batch) => batch.delete(docSnap.ref)
      );
      ops.push((batch) => batch.delete(this.patientDocRef(patientId)));
      await this.commitChunkedOps(ops);
    } catch (err) {
      this.handleError(err);
    }
  }

  async getMeasurements(): Promise<Measurement[]> {
    try {
      const snap = await getDocs(this.measurementsColRef());
      return snap.docs.map((d) => this.mapMeasurementDoc(d.id, d.data() as Measurement));
    } catch (err) {
      this.handleError(err);
    }
  }

  async saveMeasurement(measurement: Measurement): Promise<Measurement> {
    try {
      const canonical: Measurement = sanitizeForFirestore({
        ...measurement,
        updatedAt: measurement.updatedAt ?? Date.now(),
      });
      await this.touchUserRootDoc();
      await setDoc(this.measurementDocRef(canonical.id), canonical);
      return canonical;
    } catch (err) {
      this.handleError(err);
    }
  }

  async bulkSaveMeasurements(measurements: Measurement[]): Promise<void> {
    if (measurements.length === 0) return;
    try {
      await this.touchUserRootDoc();
      await this.commitChunkedOps(
        measurements.map((measurement) => (batch) => {
          batch.set(
            this.measurementDocRef(measurement.id),
            sanitizeForFirestore(measurement)
          );
        })
      );
    } catch (err) {
      this.handleError(err);
    }
  }

  async deleteMeasurement(measurementId: string): Promise<void> {
    try {
      await deleteDoc(this.measurementDocRef(measurementId));
    } catch (err) {
      this.handleError(err);
    }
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
    try {
      const [patientsSnap, measurementsSnap] = await Promise.all([
        getDocs(this.patientsColRef()),
        getDocs(this.measurementsColRef()),
      ]);
      const ops: Array<(batch: WriteBatch) => void> = [
        ...patientsSnap.docs.map((d) => (batch: WriteBatch) => batch.delete(d.ref)),
        ...measurementsSnap.docs.map((d) => (batch: WriteBatch) => batch.delete(d.ref)),
        (batch: WriteBatch) => batch.delete(this.profileDocRef()),
      ];
      await this.commitChunkedOps(ops);
    } catch (err) {
      this.handleError(err);
    }
  }

  subscribe(callbacks: AntropoRepositorySubscriptionCallbacks): () => void {
    const handleSnapshotError = (err: unknown) => {
      const normalized = normalizeFirestoreError(err);
      this.onErrorCallback?.(normalized);
      callbacks.onError?.(normalized);
    };

    const unsubProfile = onSnapshot(
      this.profileDocRef(),
      (snap) => {
        if (callbacks.onProfileChange) {
          if (!snap.exists()) {
            callbacks.onProfileChange(null);
            return;
          }
          const data = snap.data() as ProfessionalProfile;
          callbacks.onProfileChange(data.name?.trim() ? data : null);
        }
      },
      handleSnapshotError
    );

    const unsubPatients = onSnapshot(
      this.patientsColRef(),
      (snap) => {
        if (callbacks.onPatientsDelta) {
          const upserted: Patient[] = [];
          const removedIds: string[] = [];
          for (const change of snap.docChanges()) {
            if (change.type === 'removed') {
              removedIds.push(change.doc.id);
            } else {
              upserted.push(
                this.mapPatientDoc(change.doc.id, change.doc.data() as Patient)
              );
            }
          }
          if (upserted.length > 0 || removedIds.length > 0) {
            callbacks.onPatientsDelta({ upserted, removedIds });
          }
        }
      },
      handleSnapshotError
    );

    const unsubMeasurements = onSnapshot(
      this.measurementsColRef(),
      (snap) => {
        if (callbacks.onMeasurementsDelta) {
          const upserted: Measurement[] = [];
          const removedIds: string[] = [];
          for (const change of snap.docChanges()) {
            if (change.type === 'removed') {
              removedIds.push(change.doc.id);
            } else {
              upserted.push(
                this.mapMeasurementDoc(change.doc.id, change.doc.data() as Measurement)
              );
            }
          }
          if (upserted.length > 0 || removedIds.length > 0) {
            callbacks.onMeasurementsDelta({ upserted, removedIds });
          }
        }
      },
      handleSnapshotError
    );

    return () => {
      unsubProfile();
      unsubPatients();
      unsubMeasurements();
    };
  }
}
