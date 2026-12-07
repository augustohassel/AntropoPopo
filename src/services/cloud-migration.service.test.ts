import { describe, it, expect, vi } from 'vitest';
import {
  AntropoRepositorySnapshot,
  IAntropoRepository,
  IPatientReportRepository,
} from '../db/repositories/antropo-repository.interface';
import { Measurement, Patient, ProfessionalProfile } from '../types';
import { migrateAndSyncLocalDataToCloud } from './cloud-migration.service';

function createInMemoryRepo(initial: AntropoRepositorySnapshot): IAntropoRepository {
  let profile = initial.profile;
  const patients = new Map(initial.patients.map((p) => [p.id, p]));
  const measurements = new Map(initial.measurements.map((m) => [m.id, m]));

  return {
    mode: 'local',
    async getProfile() {
      return profile;
    },
    async saveProfile(p: ProfessionalProfile) {
      profile = p;
      return p;
    },
    async getPatients() {
      return Array.from(patients.values());
    },
    async savePatient(p: Patient) {
      patients.set(p.id, p);
      return p;
    },
    async bulkSavePatients(list: Patient[]) {
      for (const p of list) patients.set(p.id, p);
    },
    async deletePatient(id: string) {
      patients.delete(id);
    },
    async getMeasurements() {
      return Array.from(measurements.values());
    },
    async saveMeasurement(m: Measurement) {
      measurements.set(m.id, m);
      return m;
    },
    async bulkSaveMeasurements(list: Measurement[]) {
      for (const m of list) measurements.set(m.id, m);
    },
    async deleteMeasurement(id: string) {
      measurements.delete(id);
    },
    async getSnapshot() {
      return {
        profile,
        patients: Array.from(patients.values()),
        measurements: Array.from(measurements.values()),
      };
    },
    async clearAll() {
      profile = null;
      patients.clear();
      measurements.clear();
    },
  };
}

describe('cloud-migration.service (fusión aditiva Dexie ↔ Firestore)', () => {
  it('sube datos locales a una nube vacía y sincroniza proyecciones solo para pacientes con email', async () => {
    const localRepo = createInMemoryRepo({
      profile: { name: 'Lic. Ana', updatedAt: 1000 },
      patients: [
        {
          id: 'p1',
          name: 'Carlos Ruiz',
          email: 'CARLOS@mail.com',
          sex: 'M',
          birthDate: '1990-01-01',
          isAthlete: true,
          primaryFatMethod: 'WITHERS',
          pin: '4321',
          createdAt: 100,
          updatedAt: 200,
        },
        {
          id: 'p2',
          name: 'Sin Correo',
          sex: 'F',
          birthDate: '1995-03-03',
          isAthlete: false,
          primaryFatMethod: 'DW',
          pin: '9876',
          createdAt: 100,
          updatedAt: 200,
        },
      ],
      measurements: [
        {
          id: 'm1',
          patientId: 'p1',
          date: '2026-11-01',
          protocol: 'ISAK_L1',
          finals: { weight: 75, height: 178 },
          formulaVersion: 1,
          createdAt: 100,
          updatedAt: 200,
        },
      ],
    });

    const cloudRepo = createInMemoryRepo({
      profile: null,
      patients: [],
      measurements: [],
    });

    const upsertReport = vi.fn().mockResolvedValue(undefined);
    const reportRepo: IPatientReportRepository = {
      upsertReport,
      deleteReport: vi.fn().mockResolvedValue(undefined),
      getReportsForPatientEmail: vi.fn().mockResolvedValue([]),
      subscribeReportsForPatientEmail: vi.fn().mockReturnValue(() => {}),
    };

    const result = await migrateAndSyncLocalDataToCloud(localRepo, cloudRepo, reportRepo);

    expect(result.profileSynced).toBe(true);
    expect(result.patientsUploaded).toBe(2);
    expect(result.measurementsUploaded).toBe(1);
    expect(result.reportsSynced).toBe(1);
    expect(upsertReport).toHaveBeenCalledTimes(1);
    expect(upsertReport.mock.calls[0][0].email).toBe('carlos@mail.com');

    const cloudSnap = await cloudRepo.getSnapshot();
    expect(cloudSnap.patients).toHaveLength(2);
    expect(cloudSnap.measurements).toHaveLength(1);
  });

  it('fusiona sin duplicar cuando ambos dispositivos tienen el mismo paciente y mediciones distintas', async () => {
    const localRepo = createInMemoryRepo({
      profile: { name: 'Lic. Ana Viejo', updatedAt: 500 },
      patients: [
        {
          id: 'local-id',
          name: 'Carlos Ruiz',
          email: 'carlos@mail.com',
          sex: 'M',
          birthDate: '1990-01-01',
          isAthlete: true,
          primaryFatMethod: 'WITHERS',
          pin: '4321',
          createdAt: 100,
          updatedAt: 200,
        },
      ],
      measurements: [
        {
          id: 'm-local-new',
          patientId: 'local-id',
          date: '2026-12-05',
          protocol: 'ISAK_L1',
          finals: { weight: 74, height: 178 },
          formulaVersion: 1,
          createdAt: 300,
          updatedAt: 300,
        },
        {
          id: 'm-dup',
          patientId: 'local-id',
          date: '2026-11-01',
          protocol: 'ISAK_L1',
          finals: { weight: 75, height: 178 },
          formulaVersion: 1,
          createdAt: 100,
          updatedAt: 100,
        },
      ],
    });

    const cloudRepo = createInMemoryRepo({
      profile: { name: 'Lic. Ana Nuevo', updatedAt: 900 },
      patients: [
        {
          id: 'remote-id',
          name: 'Carlos Ruiz',
          sex: 'M',
          birthDate: '1990-01-01',
          isAthlete: true,
          primaryFatMethod: 'WITHERS',
          pin: '4321',
          createdAt: 100,
          updatedAt: 200,
        },
      ],
      measurements: [
        {
          id: 'm-remote-1',
          patientId: 'remote-id',
          date: '2026-11-01',
          protocol: 'ISAK_L1',
          finals: { weight: 75, height: 178 },
          formulaVersion: 1,
          createdAt: 100,
          updatedAt: 100,
        },
      ],
    });

    const result = await migrateAndSyncLocalDataToCloud(localRepo, cloudRepo);

    expect(result.profileSynced).toBe(false);
    expect(result.totalPatients).toBe(1);
    expect(result.measurementsUploaded).toBe(1);
    expect(result.totalMeasurements).toBe(2);

    const cloudSnap = await cloudRepo.getSnapshot();
    expect(cloudSnap.patients[0].id).toBe('remote-id');
    expect(cloudSnap.patients[0].email).toBe('carlos@mail.com');
    expect(cloudSnap.measurements.every((m) => m.patientId === 'remote-id')).toBe(true);

    // Verificar que el espejo local no conserve pacientes ni mediciones huérfanas tras remapeo
    const localSnap = await localRepo.getSnapshot();
    expect(localSnap.patients).toHaveLength(1);
    expect(localSnap.patients[0].id).toBe('remote-id');
    expect(localSnap.measurements).toHaveLength(2);
    expect(localSnap.measurements.every((m) => m.patientId === 'remote-id')).toBe(true);
  });

  it('respeta la revocación local de email más reciente y elimina la proyección /patientReports', async () => {
    const localRepo = createInMemoryRepo({
      profile: { name: 'Lic. Ana', updatedAt: 1000 },
      patients: [
        {
          id: 'p1',
          name: 'Laura Gómez',
          email: undefined,
          sex: 'F',
          birthDate: '1994-05-10',
          isAthlete: true,
          primaryFatMethod: 'WITHERS',
          pin: '8492',
          createdAt: 100,
          updatedAt: 5000, // Más reciente que remoto -> removió email
        },
      ],
      measurements: [],
    });

    const cloudRepo = createInMemoryRepo({
      profile: { name: 'Lic. Ana', updatedAt: 1000 },
      patients: [
        {
          id: 'p1',
          name: 'Laura Gómez',
          email: 'laura@mail.com',
          sex: 'F',
          birthDate: '1994-05-10',
          isAthlete: true,
          primaryFatMethod: 'WITHERS',
          pin: '8492',
          createdAt: 100,
          updatedAt: 2000,
        },
      ],
      measurements: [],
    });

    const deleteReport = vi.fn().mockResolvedValue(undefined);
    const upsertReport = vi.fn().mockResolvedValue(undefined);
    const reportRepo: IPatientReportRepository = {
      upsertReport,
      deleteReport,
      getReportsForPatientEmail: vi.fn().mockResolvedValue([]),
      subscribeReportsForPatientEmail: vi.fn().mockReturnValue(() => {}),
    };

    const result = await migrateAndSyncLocalDataToCloud(localRepo, cloudRepo, reportRepo);

    expect(result.reportsSynced).toBe(0);
    expect(result.reportsRevoked).toBe(1);
    expect(deleteReport).toHaveBeenCalledWith('p1');
    expect(upsertReport).not.toHaveBeenCalled();

    const cloudSnap = await cloudRepo.getSnapshot();
    expect(cloudSnap.patients[0].email).toBeUndefined();
  });

  it('respeta la eliminación local de notes y sharedNotes al fusionar un paciente más reciente', async () => {
    const localRepo = createInMemoryRepo({
      profile: { name: 'Lic. Ana', updatedAt: 1000 },
      patients: [
        {
          id: 'p1',
          name: 'Laura Gómez',
          email: 'laura@mail.com',
          sex: 'F',
          birthDate: '1994-05-10',
          isAthlete: true,
          primaryFatMethod: 'WITHERS',
          pin: '8492',
          createdAt: 100,
          updatedAt: 6000, // Más reciente que remoto -> borró ambas notas (claves ausentes)
        },
      ],
      measurements: [
        {
          id: 'm1',
          patientId: 'p1',
          date: '2026-12-01',
          protocol: 'ISAK_L1',
          finals: { weight: 60, height: 168 },
          formulaVersion: 1,
          createdAt: 100,
          updatedAt: 6000, // Más reciente que remoto -> borró notas
        },
      ],
    });

    const cloudRepo = createInMemoryRepo({
      profile: { name: 'Lic. Ana', updatedAt: 1000 },
      patients: [
        {
          id: 'p1',
          name: 'Laura Gómez',
          email: 'laura@mail.com',
          sex: 'F',
          birthDate: '1994-05-10',
          isAthlete: true,
          primaryFatMethod: 'WITHERS',
          pin: '8492',
          notes: 'Nota privada antigua',
          sharedNotes: 'Pauta compartida antigua',
          createdAt: 100,
          updatedAt: 2000,
        },
      ],
      measurements: [
        {
          id: 'm1',
          patientId: 'p1',
          date: '2026-12-01',
          protocol: 'ISAK_L1',
          finals: { weight: 60, height: 168 },
          notes: 'Nota visible antigua',
          privateNotes: 'Nota privada medición antigua',
          formulaVersion: 1,
          createdAt: 100,
          updatedAt: 2000,
        },
      ],
    });

    await migrateAndSyncLocalDataToCloud(localRepo, cloudRepo);

    const cloudSnap = await cloudRepo.getSnapshot();
    expect(cloudSnap.patients[0].notes).toBeUndefined();
    expect('notes' in cloudSnap.patients[0]).toBe(false);
    expect(cloudSnap.patients[0].sharedNotes).toBeUndefined();
    expect('sharedNotes' in cloudSnap.patients[0]).toBe(false);
    expect(cloudSnap.measurements[0].notes).toBeUndefined();
    expect(cloudSnap.measurements[0].privateNotes).toBeUndefined();
  });

  it('enriquece notes y sharedNotes faltantes al fusionar por huella demográfica sin sobrescribir las existentes en nube', async () => {
    const localRepo = createInMemoryRepo({
      profile: { name: 'Lic. Ana', updatedAt: 1000 },
      patients: [
        {
          id: 'local-fp-id',
          name: 'Martín Silva',
          sex: 'M',
          birthDate: '1992-07-15',
          isAthlete: true,
          primaryFatMethod: 'WITHERS',
          pin: '5511',
          notes: 'Nota privada local a conservar',
          sharedNotes: 'Pauta local que no debe pisar la remota',
          createdAt: 100,
          updatedAt: 500,
        },
      ],
      measurements: [],
    });

    const cloudRepo = createInMemoryRepo({
      profile: { name: 'Lic. Ana', updatedAt: 1000 },
      patients: [
        {
          id: 'remote-fp-id',
          name: 'Martín Silva',
          email: 'martin@mail.com',
          sex: 'M',
          birthDate: '1992-07-15',
          isAthlete: true,
          primaryFatMethod: 'WITHERS',
          pin: '9911',
          sharedNotes: 'Pauta ya cargada en la nube',
          createdAt: 100,
          updatedAt: 300,
        },
      ],
      measurements: [],
    });

    const result = await migrateAndSyncLocalDataToCloud(localRepo, cloudRepo);

    expect(result.patientsUploaded).toBe(1);
    const cloudSnap = await cloudRepo.getSnapshot();
    expect(cloudSnap.patients).toHaveLength(1);
    expect(cloudSnap.patients[0].id).toBe('remote-fp-id');
    expect(cloudSnap.patients[0].notes).toBe('Nota privada local a conservar');
    expect(cloudSnap.patients[0].sharedNotes).toBe('Pauta ya cargada en la nube');
  });
});
