import React, { useEffect, useState } from 'react';
import { Loader2, Mail, Stethoscope, LogOut, UserCog } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { PatientTab } from '../../components/layout/BottomNav';
import { PatientDashboard } from './PatientDashboard';
import { Measurement, Patient } from '../../types';
import { sanitizeMeasurementForPatientView } from '../../db/repositories/antropo-repository.interface';
import { normalizeNote } from '../../utils/notes';

interface PatientPortalViewProps {
  currentTab: PatientTab;
  onSelectTab?: (tab: PatientTab) => void;
}

export const PatientPortalView: React.FC<PatientPortalViewProps> = ({
  currentTab,
  onSelectTab,
}) => {
  const { user, patientReports, patientReportsLoading, switchRole, signOutUser } = useAuth();
  const [selectedReportId, setSelectedReportId] = useState<string | null>(null);

  useEffect(() => {
    if (patientReports.length === 0) {
      setSelectedReportId(null);
      return;
    }
    if (!selectedReportId || !patientReports.some((r) => r.id === selectedReportId)) {
      setSelectedReportId(patientReports[0].id);
    }
  }, [patientReports, selectedReportId]);

  if (patientReportsLoading) {
    return (
      <div className="px-4 py-16 flex flex-col items-center justify-center text-slate-500 dark:text-slate-400 space-y-3">
        <Loader2 className="w-8 h-8 text-brand-400 animate-spin" />
        <p className="text-xs font-semibold">Cargando tus informes antropométricos...</p>
      </div>
    );
  }

  if (patientReports.length === 0) {
    return (
      <div className="px-4 py-8 sm:px-6 max-w-md mx-auto animate-fade-up">
        <div className="glass-panel p-6 rounded-2xl border border-slate-200 dark:border-slate-800 space-y-4 text-center shadow-2xl">
          <div className="w-12 h-12 rounded-2xl bg-brand-500/15 border border-brand-500/30 flex items-center justify-center mx-auto">
            <Mail className="w-6 h-6 text-brand-400" />
          </div>

          <div className="space-y-1.5">
            <span className="text-[10px] font-bold uppercase tracking-wider text-brand-400">
              Portal del Paciente
            </span>
            <h2 className="text-lg font-bold text-slate-900 dark:text-white">
              Aún no tenés informes asociados
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed">
              Iniciaste sesión con{' '}
              <strong className="text-slate-800 dark:text-slate-200">{user?.email || 'tu cuenta de Google'}</strong>,
              pero todavía ningún profesional vinculó este correo en su ficha de paciente.
            </p>
          </div>

          <div className="p-3.5 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 text-left text-[11px] text-slate-700 dark:text-slate-300 space-y-1.5">
            <p className="font-semibold text-slate-900 dark:text-white">¿Cómo habilitar tus resultados?</p>
            <ol className="list-decimal list-inside space-y-1 text-slate-500 dark:text-slate-400">
              <li>
                Pasale tu correo <span className="font-mono text-brand-600 dark:text-brand-300">{user?.email}</span> a tu nutricionista.
              </li>
              <li>
                Cuando lo cargue en tu ficha y sincronice con Google, tu historial y evolución aparecerán aquí automáticamente.
              </li>
            </ol>
          </div>

          <div className="pt-2 flex flex-col gap-2">
            <button
              type="button"
              onClick={() => switchRole('professional')}
              className="w-full py-2.5 px-4 rounded-xl bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 border border-slate-300 dark:border-slate-700 text-xs font-semibold text-slate-800 dark:text-slate-200 flex items-center justify-center gap-1.5 transition-colors"
            >
              <UserCog className="w-4 h-4 text-brand-400" />
              <span>Cambiar a Modo Profesional</span>
            </button>
            <button
              type="button"
              onClick={() => void signOutUser()}
              className="w-full py-2.5 px-4 rounded-xl bg-slate-50 dark:bg-slate-950 hover:bg-slate-100 dark:hover:bg-slate-900 border border-slate-200 dark:border-slate-800 text-xs font-semibold text-slate-500 dark:text-slate-400 hover:text-rose-500 dark:hover:text-rose-400 flex items-center justify-center gap-1.5 transition-colors"
            >
              <LogOut className="w-3.5 h-3.5" />
              <span>Cerrar sesión / Usar otra cuenta</span>
            </button>
          </div>
        </div>
      </div>
    );
  }

  const activeReport =
    patientReports.find((r) => r.id === selectedReportId) ?? patientReports[0];

  const normalizedSharedNotes = normalizeNote(activeReport.patient.sharedNotes);

  const mappedPatient: Patient = {
    id: activeReport.patient.id,
    name: activeReport.patient.name,
    email: activeReport.patientEmail,
    sex: activeReport.patient.sex,
    birthDate: activeReport.patient.birthDate,
    isAthlete: activeReport.patient.isAthlete,
    primaryFatMethod: activeReport.patient.primaryFatMethod,
    pin: '',
    ...(normalizedSharedNotes !== undefined ? { sharedNotes: normalizedSharedNotes } : {}),
    professional: activeReport.professional,
    createdAt: activeReport.updatedAt,
    updatedAt: activeReport.updatedAt,
  };

  const mappedMeasurements: Measurement[] = activeReport.measurements.map((m) => ({
    ...sanitizeMeasurementForPatientView(m as Measurement),
    patientId: activeReport.patient.id,
  }));

  return (
    <div className="w-full">
      {patientReports.length > 1 && (
        <div className="px-3 pt-4 sm:px-6 w-full">
          <div className="glass-panel p-3 rounded-2xl border border-slate-200 dark:border-slate-800 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
            <span className="text-[10px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400 flex items-center gap-1.5 shrink-0">
              <Stethoscope className="w-3.5 h-3.5 text-brand-400" />
              <span>Profesional / Ficha ({patientReports.length})</span>
            </span>
            <select
              value={activeReport.id}
              onChange={(e) => setSelectedReportId(e.target.value)}
              className="w-full sm:w-auto sm:min-w-[280px] bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-xl px-3 py-2 text-xs text-slate-900 dark:text-white focus:outline-none focus:border-brand-500"
            >
              {patientReports.map((rep) => (
                <option key={rep.id} value={rep.id}>
                  {rep.professional?.name || 'Profesional'} — {rep.patient.name} ({rep.measurements.length}{' '}
                  {rep.measurements.length === 1 ? 'control' : 'controles'})
                </option>
              ))}
            </select>
          </div>
        </div>
      )}

      <PatientDashboard
        key={activeReport.id}
        patient={mappedPatient}
        measurements={mappedMeasurements}
        currentTab={currentTab}
        onSelectTab={onSelectTab}
        professional={activeReport.professional}
      />
    </div>
  );
};
