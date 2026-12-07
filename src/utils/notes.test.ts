import { describe, it, expect } from 'vitest';
import {
  normalizeMeasurementNotes,
  normalizeNote,
  normalizePatientNotes,
  PRIVATE_NOTE_MAX_LENGTH,
  SHARED_NOTE_MAX_LENGTH,
  validateNoteLength,
} from './notes';

describe('notes utilities', () => {
  describe('normalizeNote', () => {
    it('recorta espacios en blanco en los extremos preservando saltos de línea internos', () => {
      expect(normalizeNote('  Línea 1\nLínea 2  ')).toBe('Línea 1\nLínea 2');
    });

    it('retorna undefined para strings vacíos, solo espacios o null/undefined', () => {
      expect(normalizeNote('')).toBeUndefined();
      expect(normalizeNote('    \n\t   ')).toBeUndefined();
      expect(normalizeNote(undefined)).toBeUndefined();
      expect(normalizeNote(null)).toBeUndefined();
    });
  });

  describe('validateNoteLength', () => {
    it('acepta notas vacías o solo con espacios aunque excedan en espacios', () => {
      const res = validateNoteLength('   '.repeat(500), SHARED_NOTE_MAX_LENGTH);
      expect(res.isValid).toBe(true);
      expect(res.length).toBe(0);
    });

    it('acepta una nota en el límite exacto de caracteres', () => {
      const exactShared = 'a'.repeat(SHARED_NOTE_MAX_LENGTH);
      const exactPrivate = 'b'.repeat(PRIVATE_NOTE_MAX_LENGTH);

      expect(validateNoteLength(exactShared, SHARED_NOTE_MAX_LENGTH).isValid).toBe(true);
      expect(validateNoteLength(exactPrivate, PRIVATE_NOTE_MAX_LENGTH).isValid).toBe(true);
    });

    it('rechaza notas que superan el límite máximo e informa el exceso (caso de falla)', () => {
      const overShared = 'x'.repeat(SHARED_NOTE_MAX_LENGTH + 1);
      const res = validateNoteLength(overShared, SHARED_NOTE_MAX_LENGTH, 'La nota visible');

      expect(res.isValid).toBe(false);
      expect(res.length).toBe(SHARED_NOTE_MAX_LENGTH + 1);
      expect(res.error).toContain(`${SHARED_NOTE_MAX_LENGTH}`);
      expect(res.error).toContain('La nota visible');
    });
  });

  describe('normalizePatientNotes y normalizeMeasurementNotes', () => {
    it('recorta notas válidas y elimina claves vacías o undefined en pacientes', () => {
      const cleaned = normalizePatientNotes({
        id: 'p1',
        notes: '   ',
        sharedNotes: '  Pauta activa  ',
      });
      expect('notes' in cleaned).toBe(false);
      expect(cleaned.sharedNotes).toBe('Pauta activa');

      const allEmpty = normalizePatientNotes({
        id: 'p2',
        notes: undefined,
        sharedNotes: '\n\t',
      });
      expect('notes' in allEmpty).toBe(false);
      expect('sharedNotes' in allEmpty).toBe(false);
    });

    it('recorta notas válidas y elimina claves vacías o undefined en mediciones', () => {
      const cleaned = normalizeMeasurementNotes({
        id: 'm1',
        notes: '  Buen control  ',
        privateNotes: '   ',
      });
      expect(cleaned.notes).toBe('Buen control');
      expect('privateNotes' in cleaned).toBe(false);
    });
  });
});
