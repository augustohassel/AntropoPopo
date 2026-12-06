import { describe, it, expect, afterEach } from 'vitest';
import {
  getFirebaseClient,
  getFirebaseOptions,
  isFirebaseConfigured,
  loadFirebaseClient,
  setFirebaseEnvOverrideForTests,
} from './firebase-client';

describe('firebase-client (inicialización perezosa y degradación Local-First)', () => {
  afterEach(() => {
    setFirebaseEnvOverrideForTests(null);
  });

  it('retorna null y modo local-only cuando faltan variables VITE_FIREBASE_*', async () => {
    setFirebaseEnvOverrideForTests({
      VITE_FIREBASE_API_KEY: '',
      VITE_FIREBASE_AUTH_DOMAIN: '',
      VITE_FIREBASE_PROJECT_ID: '',
      VITE_FIREBASE_APP_ID: '',
    });

    expect(getFirebaseOptions()).toBeNull();
    expect(isFirebaseConfigured()).toBe(false);

    const syncClient = getFirebaseClient();
    expect(syncClient.isConfigured).toBe(false);
    expect(syncClient.auth).toBeNull();
    expect(syncClient.db).toBeNull();

    const loaded = await loadFirebaseClient();
    expect(loaded.isConfigured).toBe(false);
    expect(loaded.auth).toBeNull();
    expect(loaded.db).toBeNull();
  });

  it('rechaza configuración incompleta si falta alguna de las 4 variables requeridas', () => {
    setFirebaseEnvOverrideForTests({
      VITE_FIREBASE_API_KEY: 'api-key',
      VITE_FIREBASE_AUTH_DOMAIN: 'antropopopo-app.firebaseapp.com',
      VITE_FIREBASE_PROJECT_ID: 'antropopopo-app',
      VITE_FIREBASE_APP_ID: '   ',
    });

    expect(getFirebaseOptions()).toBeNull();
    expect(isFirebaseConfigured()).toBe(false);
  });

  it('extrae y limpia espacios de las 4 variables cuando están completas', () => {
    const opts = getFirebaseOptions({
      VITE_FIREBASE_API_KEY: '  AIzaTestKey  ',
      VITE_FIREBASE_AUTH_DOMAIN: ' antropopopo-app.firebaseapp.com ',
      VITE_FIREBASE_PROJECT_ID: ' antropopopo-app ',
      VITE_FIREBASE_APP_ID: ' 1:123456:web:abcdef ',
    });

    expect(opts).toEqual({
      apiKey: 'AIzaTestKey',
      authDomain: 'antropopopo-app.firebaseapp.com',
      projectId: 'antropopopo-app',
      appId: '1:123456:web:abcdef',
    });
    expect(
      isFirebaseConfigured({
        VITE_FIREBASE_API_KEY: 'AIzaTestKey',
        VITE_FIREBASE_AUTH_DOMAIN: 'antropopopo-app.firebaseapp.com',
        VITE_FIREBASE_PROJECT_ID: 'antropopopo-app',
        VITE_FIREBASE_APP_ID: '1:123456:web:abcdef',
      })
    ).toBe(true);
  });
});
