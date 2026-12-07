import { describe, it, expect } from 'vitest';
import {
  encryptPayload,
  decryptPayload,
  createShareableLink,
  extractImportTokenFromHash,
  generateRandomPin,
} from './crypto';
import {
  buildSharedReportPayload,
  sanitizeSharedReportPayload,
} from '../db/repositories/antropo-repository.interface';
import { Measurement, Patient, SharedReportPayload } from '../types';

describe('Cifrado y Compartición AES-GCM (Web Crypto)', () => {
  it('cifra y descifra correctamente un payload con PIN', async () => {
    const data = {
      patient: { id: 'p-1', name: 'Augusto' },
      measurements: [{ id: 'm-1', date: '2026-10-10' }],
    };
    const pin = '1234';

    const encrypted = await encryptPayload(data, pin);
    expect(typeof encrypted).toBe('string');
    expect(encrypted.length).toBeGreaterThan(20);

    const decrypted = await decryptPayload<typeof data>(encrypted, pin);
    expect(decrypted).toEqual(data);
  });

  it('falla al descifrar si el PIN es incorrecto', async () => {
    const data = { test: true };
    const encrypted = await encryptPayload(data, '1234');

    await expect(decryptPayload(encrypted, '9999')).rejects.toThrow();
  });

  it('genera y extrae el token de importación en el hash', async () => {
    const data = { hello: 'world' };
    const link = await createShareableLink(data, '4321', 'https://example.com/AntropoPopo/');

    expect(link.startsWith('https://example.com/AntropoPopo/#import=')).toBe(true);

    const hash = link.substring(link.indexOf('#'));
    const token = extractImportTokenFromHash(hash);
    expect(token).toBeTruthy();

    const recovered = await decryptPayload<typeof data>(token!, '4321');
    expect(recovered).toEqual(data);
  });

  it('autogenera un PIN aleatorio de 4 dígitos distinto de 1234', () => {
    for (let i = 0; i < 20; i++) {
      const pin = generateRandomPin();
      expect(pin).toMatch(/^[1-9][0-9]{3}$/);
      expect(pin).not.toBe('1234');
    }
  });

  it('mantiene retrocompatibilidad con enlaces históricos sin sharedNotes ni privateNotes', async () => {
    const legacyPayload = {
      patient: {
        id: 'pat-legacy',
        name: 'Paciente Histórico',
        sex: 'M',
        birthDate: '1990-01-01',
        isAthlete: true,
        primaryFatMethod: 'WITHERS',
      },
      measurements: [
        {
          id: 'meas-legacy',
          date: '2026-06-15',
          protocol: 'ISAK_L1',
          finals: { weight: 74.5, height: 178 },
          notes: 'Nota previa de consulta',
          formulaVersion: 1,
        },
      ],
      exportedAt: '2026-06-15T12:00:00.000Z',
    };

    const encrypted = await encryptPayload(legacyPayload, '4321');
    const decrypted = await decryptPayload<SharedReportPayload>(encrypted, '4321');
    const sanitized = sanitizeSharedReportPayload(decrypted);

    expect(sanitized.patient.name).toBe('Paciente Histórico');
    expect(sanitized.patient.pin).toBe('');
    expect('sharedNotes' in sanitized.patient).toBe(false);
    expect('notes' in sanitized.patient).toBe(false);
    expect(sanitized.measurements[0].notes).toBe('Nota previa de consulta');
    expect('privateNotes' in sanitized.measurements[0]).toBe(false);
  });

  it('cifra y descifra sharedNotes y notes sin filtrar notas privadas ni alterar texto plano con caracteres HTML', async () => {
    const patient: Patient = {
      id: 'pat-sec',
      name: 'Sofía',
      email: 'sofia@example.com',
      sex: 'F',
      birthDate: '1993-08-20',
      isAthlete: false,
      primaryFatMethod: 'DW',
      pin: '5678',
      notes: 'Nota privada secreta del paciente',
      sharedNotes: '  Tomar <script>alert(1)</script> como texto plano\nLínea 2  ',
      createdAt: 1000,
      updatedAt: 2000,
    };

    const measurement: Measurement = {
      id: 'meas-sec',
      patientId: 'pat-sec',
      date: '2026-12-06',
      protocol: 'ISAK_L1',
      takes: { weight: [61, 61.2] },
      finals: { weight: 61.1, height: 165 },
      notes: 'Buen progreso general',
      privateNotes: 'Nota clínica privada de la medición',
      formulaVersion: 1,
      createdAt: 1500,
      updatedAt: 1500,
    };

    const payload = buildSharedReportPayload(patient, [measurement]);
    const encrypted = await encryptPayload(payload, patient.pin);
    const decrypted = await decryptPayload<SharedReportPayload>(encrypted, patient.pin);
    const sanitized = sanitizeSharedReportPayload(decrypted);

    expect('notes' in sanitized.patient).toBe(false);
    expect('email' in sanitized.patient).toBe(false);
    expect(sanitized.patient.pin).toBe('');
    expect(sanitized.patient.sharedNotes).toBe(
      'Tomar <script>alert(1)</script> como texto plano\nLínea 2'
    );
    expect('takes' in sanitized.measurements[0]).toBe(false);
    expect('privateNotes' in sanitized.measurements[0]).toBe(false);
    expect(sanitized.measurements[0].notes).toBe('Buen progreso general');
  });
});

