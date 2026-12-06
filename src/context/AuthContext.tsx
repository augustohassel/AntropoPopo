import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import type { User as FirebaseUser } from 'firebase/auth';
import {
  isFirebaseConfigured,
  loadFirebaseClient,
} from '../infrastructure/firebase/firebase-client';
import { RepositoryError } from '../db/repositories/antropo-repository.interface';
import {
  applyRemoteMeasurementsDeltaToLocal,
  applyRemotePatientsDeltaToLocal,
  applyRemoteProfileToLocal,
  getLocalAntropoRepository,
  setActiveCloudRepositories,
} from '../db';
import {
  CloudMigrationResult,
  migrateAndSyncLocalDataToCloud,
} from '../services/cloud-migration.service';
import { PatientReportProjection, UserRole } from '../types';

export const AUTH_ROLE_STORAGE_KEY = 'antropopopo_auth_role_v1';

export interface AuthUser {
  uid: string;
  displayName: string | null;
  email: string | null;
  photoURL: string | null;
  emailVerified: boolean;
}

export type SyncStatus =
  | 'local-only'
  | 'connecting'
  | 'migrating'
  | 'synced'
  | 'offline-cached'
  | 'error';

export interface AuthContextValue {
  isFirebaseAvailable: boolean;
  user: AuthUser | null;
  role: UserRole;
  loading: boolean;
  syncStatus: SyncStatus;
  authError: string | null;
  lastMigrationResult: CloudMigrationResult | null;
  patientReports: PatientReportProjection[];
  patientReportsLoading: boolean;
  signInWithGoogle: (targetRole?: UserRole) => Promise<void>;
  switchRole: (nextRole: UserRole) => void;
  signOutUser: () => Promise<void>;
  clearAuthError: () => void;
}

const defaultAuthContextValue: AuthContextValue = {
  isFirebaseAvailable: false,
  user: null,
  role: 'professional',
  loading: false,
  syncStatus: 'local-only',
  authError: null,
  lastMigrationResult: null,
  patientReports: [],
  patientReportsLoading: false,
  signInWithGoogle: async () => {},
  switchRole: () => {},
  signOutUser: async () => {},
  clearAuthError: () => {},
};

const AuthContext = createContext<AuthContextValue>(defaultAuthContextValue);

export function readStoredRole(): UserRole {
  try {
    if (typeof window === 'undefined' || !window.localStorage) return 'professional';
    const raw = window.localStorage.getItem(AUTH_ROLE_STORAGE_KEY);
    return raw === 'patient' ? 'patient' : 'professional';
  } catch {
    return 'professional';
  }
}

export function writeStoredRole(role: UserRole): void {
  try {
    if (typeof window === 'undefined' || !window.localStorage) return;
    window.localStorage.setItem(AUTH_ROLE_STORAGE_KEY, role);
  } catch {
    // Ignorar errores de almacenamiento local
  }
}

function mapFirebaseUser(u: FirebaseUser): AuthUser {
  return {
    uid: u.uid,
    displayName: u.displayName,
    email: u.email,
    photoURL: u.photoURL,
    emailVerified: Boolean(u.emailVerified),
  };
}

export function formatAuthErrorMessage(err: unknown): string {
  const code =
    err &&
    typeof err === 'object' &&
    'code' in err &&
    typeof (err as { code?: unknown }).code === 'string'
      ? (err as { code: string }).code
      : '';

  if (
    code === 'auth/popup-closed-by-user' ||
    code === 'auth/cancelled-popup-request'
  ) {
    return 'Inicio de sesión cancelado: cerraste la ventana de Google antes de completar el acceso. Tus datos locales siguen intactos.';
  }

  if (code === 'auth/popup-blocked') {
    return 'El navegador bloqueó la ventana emergente de Google. Habilitá los popups para este sitio e intentá nuevamente.';
  }

  if (code === 'auth/network-request-failed') {
    return 'Sin conexión a internet para iniciar sesión con Google. Podés seguir usando AntropoPopo en modo offline local.';
  }

  if (code.includes('permission-denied') || code.includes('403')) {
    return 'Acceso denegado a la nube (403). Tus datos locales siguen disponibles y protegidos en este dispositivo.';
  }

  if (err instanceof Error && err.message) {
    return `No se pudo completar la autenticación: ${err.message}`;
  }

  return 'No se pudo conectar con Google. Tus datos locales siguen seguros en este dispositivo.';
}

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const isFirebaseAvailable = useMemo(() => isFirebaseConfigured(), []);

  const [user, setUser] = useState<AuthUser | null>(null);
  const [role, setRole] = useState<UserRole>(() => readStoredRole());
  const [loading, setLoading] = useState<boolean>(isFirebaseAvailable);
  const [syncStatus, setSyncStatus] = useState<SyncStatus>(
    isFirebaseAvailable ? 'connecting' : 'local-only'
  );
  const [authError, setAuthError] = useState<string | null>(null);
  const [lastMigrationResult, setLastMigrationResult] =
    useState<CloudMigrationResult | null>(null);
  const [patientReports, setPatientReports] = useState<PatientReportProjection[]>([]);
  const [patientReportsLoading, setPatientReportsLoading] = useState<boolean>(false);
  const [reconnectTrigger, setReconnectTrigger] = useState<number>(0);

  const unsubCloudRef = useRef<(() => void) | null>(null);
  const needsReconnectSyncRef = useRef<boolean>(false);

  const handleRepositoryError = useCallback((repoError: RepositoryError) => {
    if (repoError.isPermissionDenied) {
      setSyncStatus('error');
      setAuthError(repoError.message);
    } else if (typeof navigator !== 'undefined' && navigator.onLine === false) {
      setSyncStatus('offline-cached');
    } else {
      setSyncStatus('error');
      setAuthError(repoError.message);
    }
  }, []);

  // 1. Suscripción al estado de sesión de Firebase Auth
  useEffect(() => {
    if (!isFirebaseAvailable) {
      setLoading(false);
      setSyncStatus('local-only');
      setActiveCloudRepositories(null, null);
      return;
    }

    let cancelled = false;
    let unsubAuth: (() => void) | null = null;

    void (async () => {
      const [client, { onAuthStateChanged }] = await Promise.all([
        loadFirebaseClient(),
        import('firebase/auth'),
      ]);

      if (cancelled) return;

      if (!client.isConfigured || !client.auth) {
        setLoading(false);
        setSyncStatus('local-only');
        setActiveCloudRepositories(null, null);
        return;
      }

      unsubAuth = onAuthStateChanged(client.auth, (firebaseUser) => {
        if (!firebaseUser) {
          setActiveCloudRepositories(null, null);
          setUser(null);
          setPatientReports([]);
          setPatientReportsLoading(false);
          setSyncStatus('local-only');
          setLoading(false);
          return;
        }

        setUser(mapFirebaseUser(firebaseUser));
        setAuthError(null);
        setLoading(false);
      });
    })();

    return () => {
      cancelled = true;
      if (unsubAuth) {
        unsubAuth();
      }
    };
  }, [isFirebaseAvailable]);

  // 2. Activación aislada según el rol activo (`professional` vs `patient`)
  useEffect(() => {
    if (unsubCloudRef.current) {
      unsubCloudRef.current();
      unsubCloudRef.current = null;
    }

    if (!isFirebaseAvailable || !user) {
      setActiveCloudRepositories(null, null);
      setPatientReports([]);
      setPatientReportsLoading(false);
      return;
    }

    let cancelled = false;

    void (async () => {
      const [
        client,
        { FirestoreAntropoRepository },
        { FirestorePatientReportRepository },
      ] = await Promise.all([
        loadFirebaseClient(),
        import('../db/repositories/firestore-antropo-repository'),
        import('../db/repositories/firestore-patient-report-repository'),
      ]);

      if (cancelled || !client.db) return;
      const firestoreDb = client.db;

      if (role === 'patient') {
        // Modo Paciente: estrictamente solo lectura sobre /patientReports, sin tocar IndexedDB del profesional
        setActiveCloudRepositories(null, null);
        setPatientReportsLoading(true);
        setSyncStatus('connecting');

        const reportRepo = new FirestorePatientReportRepository(
          firestoreDb,
          undefined,
          handleRepositoryError
        );

        if (!user.email) {
          setPatientReports([]);
          setPatientReportsLoading(false);
          setSyncStatus('synced');
          return;
        }

        if (!user.emailVerified) {
          setPatientReports([]);
          setPatientReportsLoading(false);
          setSyncStatus('error');
          setAuthError(
            'Tu cuenta de Google no tiene el correo electrónico verificado. Verificá tu correo para consultar tus informes.'
          );
          return;
        }

        const unsub = reportRepo.subscribeReportsForPatientEmail(
          user.email,
          (reports) => {
            if (cancelled) return;
            setPatientReports(reports);
            setPatientReportsLoading(false);
            setSyncStatus(
              typeof navigator !== 'undefined' && navigator.onLine === false
                ? 'offline-cached'
                : 'synced'
            );
          },
          (repoErr) => {
            if (cancelled) return;
            setPatientReportsLoading(false);
            handleRepositoryError(repoErr);
          }
        );

        if (cancelled) {
          unsub();
          return;
        }
        unsubCloudRef.current = unsub;
        return;
      }

      // Modo Profesional: migración aditiva Dexie ↔ /users/{uid} + proyecciones /patientReports
      setPatientReports([]);
      setPatientReportsLoading(false);

      const cloudRepo = new FirestoreAntropoRepository(
        firestoreDb,
        user.uid,
        handleRepositoryError
      );
      const reportRepo = new FirestorePatientReportRepository(
        firestoreDb,
        user.uid,
        handleRepositoryError
      );

      setSyncStatus('migrating');
      needsReconnectSyncRef.current = false;
      try {
        const migrationRes = await migrateAndSyncLocalDataToCloud(
          getLocalAntropoRepository(),
          cloudRepo,
          reportRepo
        );
        if (cancelled) return;
        setLastMigrationResult(migrationRes);
        setActiveCloudRepositories(cloudRepo, reportRepo);
        setSyncStatus(
          typeof navigator !== 'undefined' && navigator.onLine === false
            ? 'offline-cached'
            : 'synced'
        );
      } catch (err) {
        if (cancelled) return;
        const isOffline =
          typeof navigator !== 'undefined' && navigator.onLine === false;
        if (isOffline) {
          needsReconnectSyncRef.current = true;
          setActiveCloudRepositories(cloudRepo, reportRepo);
          setSyncStatus('offline-cached');
        } else {
          const code =
            err && typeof err === 'object' && 'code' in err
              ? String((err as { code?: unknown }).code)
              : 'migration-error';
          handleRepositoryError({
            code,
            message: formatAuthErrorMessage(err),
            isPermissionDenied: code.includes('permission-denied'),
          });
          setActiveCloudRepositories(null, null);
        }
        return;
      }

      const unsub = cloudRepo.subscribe({
        onProfileChange: (remoteProfile) => {
          void applyRemoteProfileToLocal(remoteProfile);
        },
        onPatientsDelta: (delta) => {
          void applyRemotePatientsDeltaToLocal(delta);
        },
        onMeasurementsDelta: (delta) => {
          void applyRemoteMeasurementsDeltaToLocal(delta);
        },
        onError: handleRepositoryError,
      });

      if (cancelled) {
        unsub();
        return;
      }
      unsubCloudRef.current = unsub;
    })();

    return () => {
      cancelled = true;
      if (unsubCloudRef.current) {
        unsubCloudRef.current();
        unsubCloudRef.current = null;
      }
    };
  }, [handleRepositoryError, isFirebaseAvailable, reconnectTrigger, role, user]);

  // 3. Seguimiento de conectividad online/offline con recuperación tras arranque offline
  useEffect(() => {
    if (typeof window === 'undefined') return;

    const handleOnline = () => {
      if (user) {
        if (needsReconnectSyncRef.current) {
          needsReconnectSyncRef.current = false;
          setReconnectTrigger((n) => n + 1);
        } else {
          setSyncStatus((prev) => (prev === 'error' ? prev : 'synced'));
        }
      }
    };

    const handleOffline = () => {
      if (user) {
        setSyncStatus('offline-cached');
      }
    };

    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);
    return () => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
    };
  }, [user]);

  const signInWithGoogle = useCallback(
    async (targetRole?: UserRole) => {
      setAuthError(null);

      if (!isFirebaseAvailable) {
        setAuthError(
          'La sincronización en la nube no está configurada en este entorno (faltan variables VITE_FIREBASE_*). Tus datos siguen operando 100% en modo local.'
        );
        return;
      }

      const previousRole = role;
      if (targetRole) {
        setRole(targetRole);
        writeStoredRole(targetRole);
      }

      try {
        setLoading(true);
        const [client, { signInWithPopup }] = await Promise.all([
          loadFirebaseClient(),
          import('firebase/auth'),
        ]);
        if (!client.auth || !client.googleProvider) {
          if (targetRole) {
            setRole(previousRole);
            writeStoredRole(previousRole);
          }
          setAuthError(
            'No se pudo inicializar el proveedor de autenticación de Google en este entorno.'
          );
          return;
        }
        await signInWithPopup(client.auth, client.googleProvider);
      } catch (err) {
        if (targetRole) {
          setRole(previousRole);
          writeStoredRole(previousRole);
        }
        setAuthError(formatAuthErrorMessage(err));
      } finally {
        setLoading(false);
      }
    },
    [isFirebaseAvailable, role]
  );

  const switchRole = useCallback((nextRole: UserRole) => {
    setAuthError(null);
    setRole(nextRole);
    writeStoredRole(nextRole);
  }, []);

  const signOutUser = useCallback(async () => {
    setAuthError(null);
    if (unsubCloudRef.current) {
      unsubCloudRef.current();
      unsubCloudRef.current = null;
    }
    setActiveCloudRepositories(null, null);

    if (isFirebaseAvailable) {
      try {
        const [client, { signOut: firebaseSignOut }] = await Promise.all([
          loadFirebaseClient(),
          import('firebase/auth'),
        ]);
        if (client.auth) {
          await firebaseSignOut(client.auth);
        }
      } catch (err) {
        setAuthError(formatAuthErrorMessage(err));
      }
    }

    setUser(null);
    setPatientReports([]);
    setPatientReportsLoading(false);
    setRole('professional');
    writeStoredRole('professional');
    setSyncStatus('local-only');
  }, [isFirebaseAvailable]);

  const clearAuthError = useCallback(() => {
    setAuthError(null);
  }, []);

  const contextValue = useMemo<AuthContextValue>(
    () => ({
      isFirebaseAvailable,
      user,
      role,
      loading,
      syncStatus,
      authError,
      lastMigrationResult,
      patientReports,
      patientReportsLoading,
      signInWithGoogle,
      switchRole,
      signOutUser,
      clearAuthError,
    }),
    [
      authError,
      clearAuthError,
      isFirebaseAvailable,
      lastMigrationResult,
      loading,
      patientReports,
      patientReportsLoading,
      role,
      signInWithGoogle,
      signOutUser,
      switchRole,
      syncStatus,
      user,
    ]
  );

  return <AuthContext.Provider value={contextValue}>{children}</AuthContext.Provider>;
};

export function useAuth(): AuthContextValue {
  return useContext(AuthContext);
}
