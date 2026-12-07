import { describe, it, expect } from 'vitest';
import {
  buildPatientPreviewData,
  buildPatientReportId,
  buildPatientReportProjection,
  buildSharedReportPayload,
  isValidEmail,
  normalizePatientEmail,
  sanitizeMeasurementForPatientView,
  sanitizePatientForPatientView,
  sanitizePatientReportProjection,
  sanitizeSharedReportPayload,
} from './antropo-repository.interface';
import {
  chunkArray,
  FIRESTORE_BATCH_LIMIT,
  normalizeFirestoreError,
  sanitizeForFirestore,
} from './firestore-antropo-repository';
import { Measurement, Patient, ProfessionalProfile } from '../../types';

const samplePatient: Patient = {
  id: 'pat-1',
  name: 'Laura Gómez',
  email: '  Laura.Gomez@Example.COM  ',
  sex: 'F',
  birthDate: '1994-05-10',
  isAthlete: true,
  primaryFatMethod: 'WITHERS',
  pin: '8492',
  notes: 'Nota privada del consultorio',
  sharedNotes: 'Mantener hidratación diaria y 3 sesiones de fuerza.',
  createdAt: 1000,
  updatedAt: 2000,
};

const sampleMeasurement: Measurement = {
  id: 'meas-1',
  patientId: 'pat-1',
  date: '2026-12-01',
  protocol: 'ISAK_L1',
  takes: {
    weight: [60.2, 60.4],
    triceps: [10.0, 10.2],
  },
  finals: {
    weight: 60.3,
    height: 168,
    triceps: 10.1,
  },
  notes: 'Buena hidratación',
  privateNotes: 'Evaluar calibración del plicómetro en próximo control',
  formulaVersion: 1,
  createdAt: 1500,
  updatedAt: 1500,
};

const sampleProfessional: ProfessionalProfile = {
  name: 'Lic. María Pérez',
  license: 'MN 12345',
  phone: '+54 9 11 5555-5555',
  email: 'maria@nutri.com',
};

describe('Repositorios y proyecciones /patientReports', () => {
  it('normaliza y valida correos electrónicos del paciente correctamente', () => {
    expect(normalizePatientEmail('  Juan.Perez@Gmail.COM ')).toBe('juan.perez@gmail.com');
    expect(normalizePatientEmail('   ')).toBeUndefined();
    expect(normalizePatientEmail(undefined)).toBeUndefined();

    expect(isValidEmail('juan@dominio.com')).toBe(true);
    expect(isValidEmail('invalido')).toBe(false);
    expect(isValidEmail('sin@dominio')).toBe(false);
    expect(isValidEmail('')).toBe(false);
  });

  it('genera ID determinístico {nutritionistUid}_{patientId}', () => {
    expect(buildPatientReportId('uid-nutri-1', 'pat-99')).toBe('uid-nutri-1_pat-99');
  });

  it('construye proyección sanitizada SIN pin, SIN takes y con patientEmail en minúsculas', () => {
    const otherMeasurement: Measurement = {
      ...sampleMeasurement,
      id: 'meas-other',
      patientId: 'pat-otro',
    };

    const projection = buildPatientReportProjection(
      'uid-nutri-1',
      samplePatient,
      [sampleMeasurement, otherMeasurement],
      sampleProfessional
    );

    expect(projection).not.toBeNull();
    expect(projection!.id).toBe('uid-nutri-1_pat-1');
    expect(projection!.nutritionistUid).toBe('uid-nutri-1');
    expect(projection!.patientEmail).toBe('laura.gomez@example.com');
    expect('pin' in projection!.patient).toBe(false);
    expect('notes' in projection!.patient).toBe(false);
    expect(projection!.patient.sharedNotes).toBe(
      'Mantener hidratación diaria y 3 sesiones de fuerza.'
    );
    expect(projection!.measurements).toHaveLength(1);
    expect('takes' in projection!.measurements[0]).toBe(false);
    expect('privateNotes' in projection!.measurements[0]).toBe(false);
    expect(projection!.measurements[0].notes).toBe('Buena hidratación');
    expect(projection!.measurements[0].finals.weight).toBe(60.3);
    expect(projection!.professional?.name).toBe('Lic. María Pérez');
  });

  it('omite notas vacías o solo espacios en proyecciones y sanitizadores de vista paciente', () => {
    const patientWithBlankShared: Patient = {
      ...samplePatient,
      sharedNotes: '    \n  ',
    };
    const measWithBlankNotes: Measurement = {
      ...sampleMeasurement,
      notes: '   ',
      privateNotes: 'Privada que nunca debe filtrarse',
    };

    const projection = buildPatientReportProjection(
      'uid-nutri-1',
      patientWithBlankShared,
      [measWithBlankNotes],
      sampleProfessional
    );
    expect(projection).not.toBeNull();
    expect('sharedNotes' in projection!.patient).toBe(false);
    expect('notes' in projection!.patient).toBe(false);
    expect('notes' in projection!.measurements[0]).toBe(false);
    expect('privateNotes' in projection!.measurements[0]).toBe(false);

    const sanitizedPatient = sanitizePatientForPatientView(samplePatient, sampleProfessional);
    expect(sanitizedPatient.pin).toBe('');
    expect('notes' in sanitizedPatient).toBe(false);
    expect('email' in sanitizedPatient).toBe(false);
    expect(sanitizedPatient.sharedNotes).toBe(
      'Mantener hidratación diaria y 3 sesiones de fuerza.'
    );

    const sanitizedMeas = sanitizeMeasurementForPatientView(sampleMeasurement);
    expect('takes' in sanitizedMeas).toBe(false);
    expect('privateNotes' in sanitizedMeas).toBe(false);
    expect(sanitizedMeas.notes).toBe('Buena hidratación');
  });

  it('elimina defensivamente campos privados al sanitizar una proyección leída de Firestore', () => {
    const taintedProjection = {
      id: 'uid-1_pat-1',
      nutritionistUid: 'uid-1',
      patientId: 'pat-1',
      patientEmail: 'laura@example.com',
      patient: {
        id: 'pat-1',
        name: 'Laura',
        sex: 'F' as const,
        birthDate: '1994-05-10',
        isAthlete: true,
        primaryFatMethod: 'WITHERS' as const,
        pin: '9999',
        notes: 'Fuga privada paciente',
        sharedNotes: '  Pauta visible  ',
      },
      measurements: [
        {
          ...sampleMeasurement,
          privateNotes: 'Fuga privada medición',
        },
      ],
      updatedAt: 2000,
    };

    const clean = sanitizePatientReportProjection(taintedProjection as any);
    expect('pin' in clean.patient).toBe(false);
    expect('notes' in clean.patient).toBe(false);
    expect(clean.patient.sharedNotes).toBe('Pauta visible');
    expect('takes' in clean.measurements[0]).toBe(false);
    expect('privateNotes' in clean.measurements[0]).toBe(false);
  });

  it('excluye notas privadas, pin y takes en buildSharedReportPayload (ShareModal) y buildPatientPreviewData (App preview)', () => {
    const sharedPayload = buildSharedReportPayload(
      samplePatient,
      [sampleMeasurement],
      sampleProfessional,
      '2026-12-06T23:00:00.000Z'
    );

    expect('pin' in sharedPayload.patient).toBe(false);
    expect('notes' in sharedPayload.patient).toBe(false);
    expect('email' in sharedPayload.patient).toBe(false);
    expect(sharedPayload.patient.sharedNotes).toBe(
      'Mantener hidratación diaria y 3 sesiones de fuerza.'
    );
    expect(sharedPayload.measurements).toHaveLength(1);
    expect('takes' in sharedPayload.measurements[0]).toBe(false);
    expect('privateNotes' in sharedPayload.measurements[0]).toBe(false);
    expect(sharedPayload.measurements[0].notes).toBe('Buena hidratación');

    const preview = buildPatientPreviewData(
      samplePatient,
      [sampleMeasurement],
      sampleProfessional
    );

    expect(preview.patient.pin).toBe('');
    expect('notes' in preview.patient).toBe(false);
    expect('email' in preview.patient).toBe(false);
    expect(preview.patient.sharedNotes).toBe(
      'Mantener hidratación diaria y 3 sesiones de fuerza.'
    );
    expect(preview.measurements).toHaveLength(1);
    expect('takes' in preview.measurements[0]).toBe(false);
    expect('privateNotes' in preview.measurements[0]).toBe(false);
    expect(preview.measurements[0].notes).toBe('Buena hidratación');

    const sanitizedTaintedImport = sanitizeSharedReportPayload({
      patient: samplePatient,
      professional: sampleProfessional,
      measurements: [sampleMeasurement],
      exportedAt: '2026-12-06T23:00:00.000Z',
    });

    expect(sanitizedTaintedImport.patient.pin).toBe('');
    expect('notes' in sanitizedTaintedImport.patient).toBe(false);
    expect('takes' in sanitizedTaintedImport.measurements[0]).toBe(false);
    expect('privateNotes' in sanitizedTaintedImport.measurements[0]).toBe(false);
  });

  it('retorna null al proyectar si el paciente no tiene email o es inválido', () => {
    const withoutEmail: Patient = { ...samplePatient, email: undefined };
    const invalidEmail: Patient = { ...samplePatient, email: 'no-es-un-mail' };

    expect(buildPatientReportProjection('uid-1', withoutEmail, [sampleMeasurement])).toBeNull();
    expect(buildPatientReportProjection('uid-1', invalidEmail, [sampleMeasurement])).toBeNull();
  });

  it('elimina propiedades undefined al sanitizar objetos para Firestore', () => {
    const raw = {
      id: '1',
      optional: undefined,
      nested: { a: 1, b: undefined },
      list: [{ x: 1, y: undefined }],
    };
    expect(sanitizeForFirestore(raw)).toEqual({
      id: '1',
      nested: { a: 1 },
      list: [{ x: 1 }],
    });
  });

  it('particiona colecciones grandes respetando el límite seguro de batch (<= 450)', () => {
    const items = Array.from({ length: 950 }, (_, i) => i);
    const chunks = chunkArray(items, FIRESTORE_BATCH_LIMIT);
    expect(chunks).toHaveLength(3);
    expect(chunks[0]).toHaveLength(450);
    expect(chunks[1]).toHaveLength(450);
    expect(chunks[2]).toHaveLength(50);
  });

  it('detecta y traduce errores permission-denied (403) de Firestore', () => {
    const err = normalizeFirestoreError({
      code: 'permission-denied',
      message: 'Missing or insufficient permissions.',
    });
    expect(err.isPermissionDenied).toBe(true);
    expect(err.message).toContain('403');
  });
});
