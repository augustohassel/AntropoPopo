import {
  collection,
  deleteDoc,
  doc,
  Firestore,
  getDocs,
  onSnapshot,
  query,
  QuerySnapshot,
  setDoc,
  where,
} from 'firebase/firestore';
import { Measurement, Patient, PatientReportProjection, ProfessionalProfile } from '../../types';
import {
  buildPatientReportId,
  buildPatientReportProjection,
  IPatientReportRepository,
  normalizePatientEmail,
  RepositoryError,
  sanitizePatientReportProjection,
} from './antropo-repository.interface';
import { normalizeFirestoreError, sanitizeForFirestore } from './firestore-antropo-repository';

export class FirestorePatientReportRepository implements IPatientReportRepository {
  constructor(
    private readonly firestore: Firestore,
    private readonly nutritionistUid?: string,
    private readonly onErrorCallback?: (error: RepositoryError) => void
  ) {}

  private reportsColRef() {
    return collection(this.firestore, 'patientReports');
  }

  private reportDocRef(patientId: string) {
    if (!this.nutritionistUid) {
      throw new Error('Se requiere nutritionistUid para operar sobre un informe específico.');
    }
    return doc(
      this.firestore,
      'patientReports',
      buildPatientReportId(this.nutritionistUid, patientId)
    );
  }

  private handleError(err: unknown, extraCallback?: (error: RepositoryError) => void): RepositoryError {
    const normalized = normalizeFirestoreError(err);
    this.onErrorCallback?.(normalized);
    extraCallback?.(normalized);
    return normalized;
  }

  private mapReportsSnapshot(snap: QuerySnapshot): PatientReportProjection[] {
    return snap.docs
      .map((d) =>
        sanitizePatientReportProjection({
          ...(d.data() as PatientReportProjection),
          id: d.id,
        })
      )
      .sort((a, b) => (b.updatedAt ?? 0) - (a.updatedAt ?? 0));
  }

  async upsertReport(
    patient: Patient,
    measurements: Measurement[],
    professional?: ProfessionalProfile | null
  ): Promise<void> {
    if (!this.nutritionistUid) return;

    const projection = buildPatientReportProjection(
      this.nutritionistUid,
      patient,
      measurements,
      professional
    );

    try {
      if (!projection) {
        // Si el paciente ya no tiene email válido, revocar el acceso borrando la proyección
        await deleteDoc(this.reportDocRef(patient.id));
        return;
      }

      await setDoc(this.reportDocRef(patient.id), sanitizeForFirestore(projection));
    } catch (err) {
      this.handleError(err);
      throw err;
    }
  }

  async deleteReport(patientId: string): Promise<void> {
    if (!this.nutritionistUid) return;
    try {
      await deleteDoc(this.reportDocRef(patientId));
    } catch (err) {
      this.handleError(err);
      throw err;
    }
  }

  async getReportsForPatientEmail(email: string): Promise<PatientReportProjection[]> {
    const normalizedEmail = normalizePatientEmail(email);
    if (!normalizedEmail) return [];

    try {
      const q = query(
        this.reportsColRef(),
        where('patientEmail', '==', normalizedEmail)
      );
      const snap = await getDocs(q);
      return this.mapReportsSnapshot(snap);
    } catch (err) {
      this.handleError(err);
      throw err;
    }
  }

  subscribeReportsForPatientEmail(
    email: string,
    onData: (reports: PatientReportProjection[]) => void,
    onError?: (error: RepositoryError) => void
  ): () => void {
    const normalizedEmail = normalizePatientEmail(email);
    if (!normalizedEmail) {
      onData([]);
      return () => {};
    }

    const q = query(
      this.reportsColRef(),
      where('patientEmail', '==', normalizedEmail)
    );

    return onSnapshot(
      q,
      (snap) => {
        onData(this.mapReportsSnapshot(snap));
      },
      (err) => {
        this.handleError(err, onError);
      }
    );
  }
}
