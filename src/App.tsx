import React, { useState, useEffect } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { AlertCircle, ChevronLeft, Eye, X } from 'lucide-react';
import { db, initializeDatabase, getProfessionalProfile } from './db';
import { SharedReportPayload } from './types';
import { AuthProvider, useAuth } from './context/AuthContext';
import { Header } from './components/layout/Header';
import { BottomNav, NutriTab, PatientTab } from './components/layout/BottomNav';
import { PatientList } from './features/nutri/PatientList';
import { NewMeasurementStepper } from './features/nutri/NewMeasurementStepper';
import { MeasurementDetail } from './features/nutri/MeasurementDetail';
import { SettingsView } from './features/nutri/SettingsView';
import { OnboardingView } from './features/nutri/OnboardingView';
import { PatientDashboard } from './features/patient/PatientDashboard';
import { PatientPortalView } from './features/patient/PatientPortalView';
import { ImportModal } from './features/patient/ImportModal';
import { extractImportTokenFromHash } from './utils/crypto';
import {
  buildPatientPreviewData,
  sanitizeSharedReportPayload,
} from './db/repositories/antropo-repository.interface';

const getSessionCacheKey = (token: string) => `antropopopo_shared_${token.slice(0, 32)}`;

const APP_SHELL_CLASS =
  'min-h-screen bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100 flex flex-col selection:bg-brand-500/30 selection:text-brand-900 dark:selection:text-brand-100';

const AppContent: React.FC = () => {
  const {
    user,
    role,
    loading: authLoading,
    syncStatus,
    authError,
    clearAuthError,
  } = useAuth();
  const [currentNutriTab, setCurrentNutriTab] = useState<NutriTab>('patients');
  const [currentPatientTab, setCurrentPatientTab] = useState<PatientTab>('summary');

  const [activePatientId, setActivePatientId] = useState<string | null>(null);
  const [activeMeasurementId, setActiveMeasurementId] = useState<string | null>(null);
  const [isMeasuring, setIsMeasuring] = useState(false);
  const [isPreviewingAsPatient, setIsPreviewingAsPatient] = useState(false);

  const [importToken, setImportToken] = useState<string | null>(() => {
    if (typeof window !== 'undefined') {
      return extractImportTokenFromHash(window.location.hash);
    }
    return null;
  });

  const [sharedReport, setSharedReport] = useState<SharedReportPayload | null>(() => {
    if (typeof window !== 'undefined') {
      const token = extractImportTokenFromHash(window.location.hash);
      if (token) {
        try {
          const cached = sessionStorage.getItem(getSessionCacheKey(token));
          if (cached) {
            return sanitizeSharedReportPayload(JSON.parse(cached) as SharedReportPayload);
          }
        } catch {
          // Ignorar errores de sessionStorage
        }
      }
    }
    return null;
  });

  const [isDbReady, setIsDbReady] = useState(false);

  // Consultas reactivas de Dexie (para el flujo del nutricionista)
  const patients = useLiveQuery(() => db.patients.toArray(), []);
  const measurements = useLiveQuery(() => db.measurements.toArray(), []);
  const professional = useLiveQuery(() => getProfessionalProfile(), [], 'loading' as const);

  // Detección de token legado en URL #
  useEffect(() => {
    const checkHash = () => {
      if (typeof window !== 'undefined') {
        const token = extractImportTokenFromHash(window.location.hash);
        setImportToken(token);
        if (token) {
          try {
            const cached = sessionStorage.getItem(getSessionCacheKey(token));
            setSharedReport(
              cached
                ? sanitizeSharedReportPayload(JSON.parse(cached) as SharedReportPayload)
                : null
            );
          } catch {
            setSharedReport(null);
          }
        } else {
          setSharedReport(null);
        }
      }
    };

    checkHash();
    window.addEventListener('hashchange', checkHash);
    return () => window.removeEventListener('hashchange', checkHash);
  }, []);

  // Inicialización de Dexie únicamente en flujo profesional (nunca en vista paciente ni #import=)
  useEffect(() => {
    if (importToken || (user && role === 'patient') || isDbReady) {
      return;
    }
    void initializeDatabase().then(() => {
      setIsDbReady(true);
    });
  }, [importToken, isDbReady, role, user]);

  const handleUnlockSharedReport = (payload: SharedReportPayload) => {
    setSharedReport(payload);
    setCurrentPatientTab('summary');
    if (importToken && typeof window !== 'undefined') {
      try {
        sessionStorage.setItem(getSessionCacheKey(importToken), JSON.stringify(payload));
      } catch {
        // Ignorar si sessionStorage no está disponible
      }
    }
  };

  const handleSelectPatient = (patientId: string) => {
    setActivePatientId(patientId);
    setIsPreviewingAsPatient(false);
    const patientMeas = (measurements ?? [])
      .filter((m) => m.patientId === patientId)
      .sort(
        (a, b) =>
          new Date(b.date).getTime() - new Date(a.date).getTime() ||
          b.createdAt - a.createdAt
      );

    if (patientMeas.length > 0) {
      setActiveMeasurementId(patientMeas[0].id);
    } else {
      setIsMeasuring(true);
    }
  };

  const handleSelectPatientMeasurement = (
    patientId: string,
    measurementId: string
  ) => {
    setActivePatientId(patientId);
    setActiveMeasurementId(measurementId);
    setIsMeasuring(false);
    setIsPreviewingAsPatient(false);
    setCurrentNutriTab('patients');
  };

  const handleStartNewMeasurement = (patientId?: string) => {
    const targetId = patientId || activePatientId || patients?.[0]?.id;
    if (targetId) {
      setActivePatientId(targetId);
      setIsMeasuring(true);
      setActiveMeasurementId(null);
      setIsPreviewingAsPatient(false);
      setCurrentNutriTab('patients');
    }
  };

  const handleMeasurementSaved = (measurementId: string) => {
    setIsMeasuring(false);
    setIsPreviewingAsPatient(false);
    setActiveMeasurementId(measurementId);
    setCurrentNutriTab('patients');
  };

  const renderAuthErrorBanner = () =>
    authError ? (
      <div role="alert" className="max-w-6xl w-full mx-auto px-4 sm:px-6 pt-3">
        <div className="rounded-2xl bg-amber-500/15 border border-amber-500/40 px-4 py-2.5 text-xs text-amber-800 dark:text-amber-200 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <AlertCircle className="w-4 h-4 text-amber-500 dark:text-amber-400 shrink-0" />
            <span>{authError}</span>
          </div>
          <button
            type="button"
            onClick={clearAuthError}
            className="p-1 text-amber-700/80 dark:text-amber-300/80 hover:text-slate-950 dark:hover:text-white shrink-0"
            title="Cerrar aviso"
            aria-label="Cerrar aviso de autenticación"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      </div>
    ) : null;

  const handleSelectNutriTab = (tab: NutriTab) => {
    setIsMeasuring(false);
    setIsPreviewingAsPatient(false);
    setActiveMeasurementId(null);
    setCurrentNutriTab(tab);
  };

  // ──────────────── 1. VISTA WEB EFÍMERA LEGADA DEL PACIENTE VÍA ENLACE (#import=...) ────────────────
  if (importToken) {
    if (!sharedReport) {
      return (
        <div className={APP_SHELL_CLASS}>
          <ImportModal
            isOpen={true}
            importToken={importToken}
            onUnlockSuccess={handleUnlockSharedReport}
          />
        </div>
      );
    }

    return (
      <div className={APP_SHELL_CLASS}>
        <Header subtitle="Informe Antropométrico Personal" hideAuthControls />

        <main className="flex-1 w-full max-w-lg md:max-w-4xl lg:max-w-6xl mx-auto transition-all">
          <PatientDashboard
            key={`${sharedReport.patient.id}-${importToken}`}
            patient={sharedReport.patient}
            measurements={sharedReport.measurements}
            currentTab={currentPatientTab}
            onSelectTab={setCurrentPatientTab}
            professional={sharedReport.professional ?? sharedReport.patient.professional}
          />
        </main>

        <BottomNav
          appMode="patient"
          currentNutriTab={currentNutriTab}
          currentPatientTab={currentPatientTab}
          onSelectNutriTab={() => {}}
          onSelectPatientTab={setCurrentPatientTab}
        />
      </div>
    );
  }

  // ──────────────── 2. PORTAL AUTENTICADO DEL PACIENTE (GOOGLE SIGN-IN) ────────────────
  if (user && role === 'patient') {
    return (
      <div className={APP_SHELL_CLASS}>
        <Header subtitle="Portal del Paciente" />
        {renderAuthErrorBanner()}

        <main className="flex-1 w-full max-w-lg md:max-w-4xl lg:max-w-6xl mx-auto transition-all">
          <PatientPortalView
            currentTab={currentPatientTab}
            onSelectTab={setCurrentPatientTab}
          />
        </main>

        <BottomNav
          appMode="patient"
          currentNutriTab={currentNutriTab}
          currentPatientTab={currentPatientTab}
          onSelectNutriTab={() => {}}
          onSelectPatientTab={setCurrentPatientTab}
        />
      </div>
    );
  }

  const isWaitingInitialCloudSync =
    Boolean(user) &&
    role === 'professional' &&
    (syncStatus === 'migrating' || syncStatus === 'connecting');

  if (!isDbReady || professional === 'loading' || authLoading || isWaitingInitialCloudSync) {
    return (
      <div className="min-h-screen bg-slate-50 dark:bg-slate-950 flex flex-col items-center justify-center text-slate-500 dark:text-slate-400 space-y-3">
        <div className="w-10 h-10 border-4 border-brand-500 border-t-transparent rounded-full animate-spin" />
        <p className="text-xs font-semibold tracking-wide">
          {isWaitingInitialCloudSync ? 'Sincronizando tu cuenta...' : 'Iniciando AntropoPopo...'}
        </p>
      </div>
    );
  }

  // ──────────────── 3. ONBOARDING INICIAL DEL PROFESIONAL / SELECTOR DE ROL ────────────────
  if (professional === null) {
    return (
      <div className={APP_SHELL_CLASS}>
        <Header subtitle="Acceso y Configuración Inicial" />
        {renderAuthErrorBanner()}
        <main className="flex-1 w-full max-w-lg mx-auto">
          <OnboardingView />
        </main>
      </div>
    );
  }

  // ──────────────── 4. PREVISUALIZACIÓN "VER COMO PACIENTE" DESDE EL NUTRICIONISTA ────────────────
  if (isPreviewingAsPatient && activeMeasurementId) {
    const activeMeas = measurements?.find((m) => m.id === activeMeasurementId);
    const activePat = patients?.find((p) => p.id === activeMeas?.patientId);

    if (activeMeas && activePat) {
      const allMeas = (measurements ?? []).filter((m) => m.patientId === activePat.id);
      // Sanitizar datos sensibles antes de previsualizar como paciente (sin PIN, notas privadas ni tomas crudas)
      const { patient: sanitizedPatient, measurements: sanitizedMeasurements } =
        buildPatientPreviewData(activePat, allMeas, professional);

      return (
        <div className={APP_SHELL_CLASS}>
          <Header subtitle="Vista Previa · Informe del Paciente" />
          {renderAuthErrorBanner()}

          <div className="bg-brand-500/10 border-b border-brand-500/20 px-4 py-2">
            <div className="max-w-6xl mx-auto flex items-center justify-between">
              <span className="text-xs font-semibold text-brand-700 dark:text-brand-300 flex items-center gap-1.5">
                <Eye className="w-3.5 h-3.5 text-brand-600 dark:text-brand-400" />
                <span>Previsualizando vista del paciente</span>
              </span>
              <button
                onClick={() => setIsPreviewingAsPatient(false)}
                className="flex items-center gap-1 text-xs font-bold text-slate-950 bg-brand-500 hover:bg-brand-400 px-2.5 py-1 rounded-lg transition-colors"
              >
                <ChevronLeft className="w-3.5 h-3.5" />
                <span>Volver al modo profesional</span>
              </button>
            </div>
          </div>

          <main className="flex-1 w-full max-w-lg md:max-w-4xl lg:max-w-6xl mx-auto transition-all">
            <PatientDashboard
              key={activePat.id}
              patient={sanitizedPatient}
              measurements={sanitizedMeasurements}
              currentTab={currentPatientTab}
              onSelectTab={setCurrentPatientTab}
              professional={professional}
              initialMeasurementId={activeMeas.id}
            />
          </main>

          <BottomNav
            appMode="patient"
            currentNutriTab={currentNutriTab}
            currentPatientTab={currentPatientTab}
            onSelectNutriTab={() => {}}
            onSelectPatientTab={setCurrentPatientTab}
          />
        </div>
      );
    }
  }

  // ──────────────── 5. APLICACIÓN PRINCIPAL DEL NUTRICIONISTA ────────────────
  const targetPatientForStepper =
    patients?.find((p) => p.id === activePatientId) ?? patients?.[0];

  return (
    <div className={APP_SHELL_CLASS}>
      <Header
        subtitle="Gestión Profesional ISAK Nivel 1"
        nutriNav={{
          currentTab: currentNutriTab,
          onSelectTab: handleSelectNutriTab,
        }}
      />
      {renderAuthErrorBanner()}

      <main className="flex-1 w-full max-w-lg md:max-w-4xl lg:max-w-6xl mx-auto transition-all">
        {currentNutriTab === 'patients' && (
          <>
            {/* 1. Vista de carga guiada si está en flujo de medición */}
            {isMeasuring && activePatientId && patients?.find((p) => p.id === activePatientId) ? (
              <NewMeasurementStepper
                patient={patients.find((p) => p.id === activePatientId)!}
                onCancel={() => setIsMeasuring(false)}
                onSaved={handleMeasurementSaved}
              />
            ) : activeMeasurementId ? (
              /* 2. Vista de informe detallado de medición */
              (() => {
                const activeMeas = measurements?.find((m) => m.id === activeMeasurementId);
                const activePat = patients?.find((p) => p.id === activeMeas?.patientId);
                if (!activeMeas || !activePat) return null;

                const allMeas = (measurements ?? [])
                  .filter((m) => m.patientId === activePat.id)
                  .sort(
                    (a, b) =>
                      new Date(b.date).getTime() - new Date(a.date).getTime() ||
                      b.createdAt - a.createdAt
                  );

                return (
                  <MeasurementDetail
                    measurement={activeMeas}
                    patient={activePat}
                    allPatientMeasurements={allMeas}
                    professional={professional}
                    onBack={() => setActiveMeasurementId(null)}
                    onDeleted={() => {
                      const remaining = allMeas.filter(
                        (m) => m.id !== activeMeas.id
                      );
                      setActiveMeasurementId(remaining[0]?.id ?? null);
                    }}
                    onPreviewAsPatient={() => {
                      setCurrentPatientTab('summary');
                      setIsPreviewingAsPatient(true);
                    }}
                    onSelectMeasurement={(measId) => setActiveMeasurementId(measId)}
                    onNewMeasurement={() => handleStartNewMeasurement(activePat.id)}
                  />
                );
              })()
            ) : (
              /* 3. Lista principal de pacientes */
              <PatientList
                onSelectPatient={handleSelectPatient}
                onSelectMeasurement={handleSelectPatientMeasurement}
                onNewMeasurement={handleStartNewMeasurement}
              />
            )}
          </>
        )}

        {currentNutriTab === 'new-measurement' && (
          <>
            {targetPatientForStepper ? (
              <NewMeasurementStepper
                patient={targetPatientForStepper}
                onCancel={() => setCurrentNutriTab('patients')}
                onSaved={handleMeasurementSaved}
              />
            ) : (
              <PatientList
                onSelectPatient={handleSelectPatient}
                onSelectMeasurement={handleSelectPatientMeasurement}
                onNewMeasurement={handleStartNewMeasurement}
              />
            )}
          </>
        )}

        {currentNutriTab === 'settings' && <SettingsView />}
      </main>

      {/* Navegación inferior ergonómica (solo móvil / tablet) */}
      <BottomNav
        appMode="nutri"
        currentNutriTab={currentNutriTab}
        currentPatientTab={currentPatientTab}
        onSelectNutriTab={handleSelectNutriTab}
        onSelectPatientTab={setCurrentPatientTab}
      />
    </div>
  );
};

export const App: React.FC = () => {
  return (
    <AuthProvider>
      <AppContent />
    </AuthProvider>
  );
};

export default App;
