// ─────────────────────────────────────────────────────────────
// Normalización y validación de notas del profesional
// ─────────────────────────────────────────────────────────────

/** Límite máximo de caracteres para notas visibles al paciente (protege tamaño de URLs #import= y Firestore) */
export const SHARED_NOTE_MAX_LENGTH = 1000;

/** Límite máximo de caracteres para notas privadas del profesional */
export const PRIVATE_NOTE_MAX_LENGTH = 2000;

export interface NoteValidationResult {
  isValid: boolean;
  error?: string;
  length: number;
}

/**
 * Normaliza una nota de texto plano: recorta espacios en extremos y devuelve
 * `undefined` si está vacía o contiene únicamente espacios/saltos de línea.
 */
export function normalizeNote(raw?: string | null): string | undefined {
  if (typeof raw !== 'string') return undefined;
  const trimmed = raw.trim();
  return trimmed.length > 0 ? trimmed : undefined;
}

/**
 * Valida que la longitud efectiva (texto recortado) de una nota no supere el límite permitido.
 */
export function validateNoteLength(
  raw: string | undefined | null,
  maxLength: number,
  label = 'La nota'
): NoteValidationResult {
  const normalized = normalizeNote(raw);
  const length = normalized?.length ?? 0;

  if (length > maxLength) {
    return {
      isValid: false,
      length,
      error: `${label} no puede superar los ${maxLength} caracteres (actual: ${length})`,
    };
  }

  return {
    isValid: true,
    length,
  };
}
