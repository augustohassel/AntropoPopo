import { describe, it, expect, afterEach } from 'vitest';
import {
  AUTH_ROLE_STORAGE_KEY,
  formatAuthErrorMessage,
  readStoredRole,
  writeStoredRole,
} from './AuthContext';

describe('AuthContext helpers (errores amigables y persistencia de rol)', () => {
  afterEach(() => {
    if (typeof globalThis.window !== 'undefined') {
      // Limpiar mock de window si fue creado en el test
      delete (globalThis as { window?: unknown }).window;
    }
  });

  it('traduce cancelación de popup de Google sin alarmar al usuario', () => {
    const msg = formatAuthErrorMessage({ code: 'auth/popup-closed-by-user' });
    expect(msg).toContain('Inicio de sesión cancelado');
    expect(msg).toContain('datos locales siguen intactos');
  });

  it('traduce popup bloqueado por el navegador', () => {
    const msg = formatAuthErrorMessage({ code: 'auth/popup-blocked' });
    expect(msg).toContain('bloqueó la ventana emergente');
  });

  it('traduce error de red indicando disponibilidad offline', () => {
    const msg = formatAuthErrorMessage({ code: 'auth/network-request-failed' });
    expect(msg).toContain('Sin conexión a internet');
    expect(msg).toContain('offline local');
  });

  it('traduce permission-denied / 403 de Firestore', () => {
    const msg = formatAuthErrorMessage({ code: 'firestore/permission-denied' });
    expect(msg).toContain('403');
  });

  it('usa professional por defecto cuando no existe window/localStorage', () => {
    expect(readStoredRole()).toBe('professional');
  });

  it('persiste y recupera el rol elegido en localStorage', () => {
    const store = new Map<string, string>();
    (globalThis as unknown as { window: { localStorage: Storage } }).window = {
      localStorage: {
        getItem: (k: string) => store.get(k) ?? null,
        setItem: (k: string, v: string) => {
          store.set(k, v);
        },
        removeItem: (k: string) => {
          store.delete(k);
        },
        clear: () => store.clear(),
        key: () => null,
        length: 0,
      },
    };

    expect(readStoredRole()).toBe('professional');

    writeStoredRole('patient');
    expect(store.get(AUTH_ROLE_STORAGE_KEY)).toBe('patient');
    expect(readStoredRole()).toBe('patient');

    writeStoredRole('professional');
    expect(readStoredRole()).toBe('professional');
  });
});
