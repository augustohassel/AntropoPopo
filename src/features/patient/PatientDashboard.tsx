import React, { useMemo, useState } from 'react';
import {
  Calendar,
  Compass,
  FileText,
  LineChart,
  Stethoscope,
} from 'lucide-react';
import { Measurement, Patient, ProfessionalProfile } from '../../types';
import {
  computeResults,
  formatMeasurementDateLabel,
  getPreviousMeasurement,
  getSomatotypeTrajectory,
  sortMeasurementsChronological,
} from '../../utils/calculator';
import { Somatochart } from '../../components/common/Somatochart';
import { EvolutionReport } from '../../components/common/EvolutionReport';
import {
  IndicatorHelpButton,
  IndicatorHelpSheet,
} from '../../components/common/IndicatorHelpSheet';
import {
  IndicatorHelpTrigger,
  MeasurementSummaryCards,
} from '../../components/common/MeasurementSummaryCards';
import { SkinfoldProfileCard } from '../../components/common/SkinfoldProfileCard';
import { IsakVariablesTable } from '../../components/common/IsakVariablesTable';
import { PatientTab } from '../../components/layout/BottomNav';
import {
  formatSomatotypeCategoryNote,
  getSomatotypeCategoryExplanation,
} from '../../domain/indicatorHelp';
import { normalizeNote } from '../../utils/notes';

interface PatientDashboardProps {
  patient: Patient;
  measurements: Measurement[];
  currentTab: PatientTab;
  onSelectTab?: (tab: PatientTab) => void;
  professional?: ProfessionalProfile;
  initialMeasurementId?: string;
}

export const PatientDashboard: React.FC<PatientDashboardProps> = ({
  patient,
  measurements,
  currentTab,
  onSelectTab,
  professional,
  initialMeasurementId,
}) => {
  // Orden cronológico ascendente canónico y lista más-reciente-primero para el selector
  const chronological = useMemo(
    () => sortMeasurementsChronological(measurements),
    [measurements]
  );
  const newestFirst = useMemo(() => [...chronological].reverse(), [chronological]);

  const [selectedMeasId, setSelectedMeasId] = useState<string>(() => {
    if (
      initialMeasurementId &&
      measurements.some((m) => m.id === initialMeasurementId)
    ) {
      return initialMeasurementId;
    }
    return newestFirst[0]?.id ?? '';
  });

  const [activeHelp, setActiveHelp] = useState<IndicatorHelpTrigger | null>(null);
  const patientSharedNotes = normalizeNote(patient.sharedNotes);

  if (newestFirst.length === 0) {
    return (
      <div className="px-3 pt-4 pb-32 sm:px-6 sm:pt-6 lg:pb-12 space-y-4 w-full animate-fade-up">
        <div className="p-8 text-center glass-panel rounded-2xl border border-slate-200 dark:border-slate-800">
          <p className="text-sm text-slate-500 dark:text-slate-400">
            No hay mediciones registradas para {patient.name}.
          </p>
        </div>

        {patientSharedNotes && (
          <div className="glass-panel p-4 rounded-2xl border border-brand-500/25 bg-brand-500/5 space-y-1.5 text-xs">
            <span className="text-[11px] font-bold uppercase tracking-wider text-brand-700 dark:text-brand-300 flex items-center gap-1.5">
              <FileText className="w-3.5 h-3.5 text-brand-500 dark:text-brand-400" />
              <span>Pautas y Notas del Profesional</span>
            </span>
            <p className="text-slate-700 dark:text-slate-300 leading-relaxed whitespace-pre-line break-words">
              {patientSharedNotes}
            </p>
          </div>
        )}
      </div>
    );
  }

  const currentMeasurement =
    newestFirst.find((m) => m.id === selectedMeasId) ?? newestFirst[0];
  const measurementNotes = normalizeNote(currentMeasurement.notes);

  const { previous: previousMeasurement, index: controlIndex, total: totalControls } =
    getPreviousMeasurement(chronological, currentMeasurement.id);

  const results = computeResults(
    currentMeasurement.finals,
    patient,
    currentMeasurement.date
  );

  const previousResults = previousMeasurement
    ? computeResults(previousMeasurement.finals, patient, previousMeasurement.date)
    : undefined;

  const currentDateLabel = formatMeasurementDateLabel(
    currentMeasurement,
    chronological
  );
  const previousDateLabel = previousMeasurement
    ? formatMeasurementDateLabel(previousMeasurement, chronological)
    : undefined;

  const somatotypeTrajectory = getSomatotypeTrajectory(
    chronological,
    patient,
    currentMeasurement.id
  );

  const somatotypeCategoryExplanation = getSomatotypeCategoryExplanation(
    results.somatotype?.category
  );

  const evaluator = professional || patient.professional;
  const isConsultationDesktopTab = currentTab !== 'evolution';

  return (
    <div className="px-3 pt-4 pb-32 sm:px-6 sm:pt-6 lg:pb-12 space-y-4 w-full animate-fade-up">
      {/* Encabezado con selector de consulta */}
      <div className="glass-panel p-4 rounded-2xl border border-slate-200 dark:border-slate-800 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="min-w-0">
            <span className="text-[10px] uppercase font-bold text-brand-400 tracking-wider">
              Mi Perfil Antropométrico
            </span>
            <h2 className="text-xl font-bold text-slate-900 dark:text-white truncate">
              {patient.name}
            </h2>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            {newestFirst.length > 1 && (
              <select
                aria-label="Seleccionar fecha de consulta"
                value={currentMeasurement.id}
                onChange={(e) => setSelectedMeasId(e.target.value)}
                className="bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 text-xs text-slate-900 dark:text-white rounded-xl px-3 py-1.5 focus:outline-none focus:border-brand-500"
              >
                {newestFirst.map((m, idx) => {
                  const num = newestFirst.length - idx;
                  return (
                    <option key={m.id} value={m.id}>
                      #{num} · {formatMeasurementDateLabel(m, chronological)}
                    </option>
                  );
                })}
              </select>
            )}
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-500 dark:text-slate-400 pt-2 border-t border-slate-200 dark:border-slate-800/60">
          <span className="flex items-center gap-1.5">
            <Calendar className="w-3.5 h-3.5 text-slate-400 dark:text-slate-500" />
            Consulta:{' '}
            <strong className="text-slate-800 dark:text-slate-200 font-mono">
              {currentDateLabel}
            </strong>
          </span>
          <div className="flex items-center gap-3">
            <span>Edad: {results.ageYears} años</span>
            {evaluator && (
              <span className="hidden sm:inline-flex items-center gap-1 text-slate-500 dark:text-slate-400">
                <Stethoscope className="w-3.5 h-3.5 text-brand-400" />
                <strong className="text-slate-700 dark:text-slate-200">
                  {evaluator.name}
                </strong>
              </span>
            )}
          </div>
        </div>
      </div>

      {/* Navegación Desktop (2 pestañas alineadas con el Profesional; oculta en móvil donde actúa BottomNav) */}
      {onSelectTab && (
        <div
          role="tablist"
          aria-label="Secciones del informe"
          className="hidden lg:grid grid-cols-2 p-1 bg-white/90 dark:bg-slate-900/90 rounded-2xl border border-slate-200 dark:border-slate-800"
        >
          <button
            type="button"
            role="tab"
            aria-selected={isConsultationDesktopTab}
            onClick={() => onSelectTab('summary')}
            className={`py-2 text-xs font-semibold rounded-xl transition-all flex items-center justify-center gap-1.5 ${
              isConsultationDesktopTab
                ? 'bg-slate-100 dark:bg-slate-800 text-slate-900 dark:text-white shadow-sm border border-slate-300 dark:border-slate-700/60 font-bold'
                : 'text-slate-500 dark:text-slate-400 hover:text-slate-950 dark:hover:text-white'
            }`}
          >
            <FileText className="w-3.5 h-3.5 text-brand-400" />
            <span>Consulta Actual</span>
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={!isConsultationDesktopTab}
            onClick={() => onSelectTab('evolution')}
            className={`py-2 text-xs font-semibold rounded-xl transition-all flex items-center justify-center gap-1.5 ${
              !isConsultationDesktopTab
                ? 'bg-brand-500 text-slate-950 font-bold shadow-md shadow-brand-500/20'
                : 'text-slate-500 dark:text-slate-400 hover:text-slate-950 dark:hover:text-white'
            }`}
          >
            <LineChart className="w-3.5 h-3.5" />
            <span>Evolución</span>
          </button>
        </div>
      )}

      {/* ──────────────── EVOLUCIÓN TEMPORAL ──────────────── */}
      {currentTab === 'evolution' ? (
        <EvolutionReport
          measurements={chronological}
          patient={patient}
          showHelp
          emptyStateDescription="Cuando tu nutricionista te envíe nuevas consultas, vas a poder comparar tus cambios acá."
        />
      ) : (
        /* ──────────────── CONSULTA ACTUAL (2 columnas en desktop, tabs Resumen/Somatocarta en móvil) ──────────────── */
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
          {/* Columna Izquierda (6/12 en desktop): Resumen KPI + Perfil de 8 Pliegues */}
          <div
            className={`lg:col-span-6 space-y-4 ${
              currentTab === 'summary' ? 'block' : 'hidden lg:block'
            }`}
          >
            <MeasurementSummaryCards
              results={results}
              previousResults={previousResults}
              previousDate={previousDateLabel}
              currentDate={currentMeasurement.date}
              controlIndex={controlIndex}
              totalControls={totalControls}
              showHelp
              onOpenHelp={setActiveHelp}
            />

            <SkinfoldProfileCard
              finals={currentMeasurement.finals}
              previousFinals={previousMeasurement?.finals}
              previousDate={previousDateLabel}
              distribution={results.skinfoldDistribution}
              showHelp
              onOpenHelp={setActiveHelp}
            />
          </div>

          {/* Columna Derecha (6/12 en desktop): Somatocarta + Interpretación + Tabla ISAK agrupada + Notas */}
          <div className="lg:col-span-6 flex flex-col gap-4">
            {/* Bloque Somatocarta e Interpretación */}
            <div
              className={`space-y-4 ${
                currentTab === 'somatotype' ? 'block' : 'hidden lg:block'
              }`}
            >
              <div className="glass-panel p-4 rounded-2xl border border-slate-200 dark:border-slate-800 space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2 min-w-0">
                    <Compass className="w-4 h-4 text-brand-400 shrink-0" />
                    <h3 className="text-sm font-bold text-slate-900 dark:text-white truncate">
                      Somatotipo de Heath & Carter (1990)
                    </h3>
                  </div>
                  <div className="flex items-center gap-1.5 shrink-0">
                    <span className="text-xs font-semibold px-2 py-0.5 rounded-full bg-slate-100 dark:bg-slate-800 text-brand-600 dark:text-brand-300">
                      {results.somatotype?.category ?? '—'}
                    </span>
                    <IndicatorHelpButton
                      ariaLabel="Ayuda sobre el somatotipo y la somatocarta"
                      onClick={() =>
                        setActiveHelp({
                          key: 'somatochart',
                          isMissing: !results.somatotype,
                          contextNote: formatSomatotypeCategoryNote(
                            results.somatotype?.category
                          ),
                        })
                      }
                    />
                  </div>
                </div>

                <Somatochart
                  current={results.somatotype}
                  trajectory={somatotypeTrajectory}
                  size={300}
                  showHelp
                  legendLayout="responsive"
                />
              </div>

              {/* Explicación de los 3 componentes según Carter & Heath */}
              <div className="glass-panel p-4 rounded-2xl border border-slate-200 dark:border-slate-800 space-y-3 text-xs">
                <h4 className="font-bold text-slate-900 dark:text-white uppercase tracking-wider text-[11px]">
                  Interpretación de tu Somatotipo
                </h4>

                {results.somatotype && somatotypeCategoryExplanation && (
                  <div className="p-3 rounded-xl bg-brand-500/10 border border-brand-500/20 space-y-1">
                    <div className="font-bold text-brand-700 dark:text-brand-300">
                      Tu categoría actual: {results.somatotype.category}
                    </div>
                    <p className="text-[11px] text-slate-600 dark:text-slate-300 leading-relaxed">
                      {somatotypeCategoryExplanation}
                    </p>
                  </div>
                )}

                <div className="grid grid-cols-1 sm:grid-cols-3 lg:grid-cols-1 xl:grid-cols-3 gap-2.5">
                  <div className="p-3 rounded-xl bg-rose-500/10 border border-rose-500/20">
                    <div className="flex justify-between items-center font-bold text-rose-600 dark:text-rose-300">
                      <span>Endomorfia</span>
                      <span className="font-mono text-sm">
                        {results.somatotype?.endo ?? '—'}
                      </span>
                    </div>
                    <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-1 leading-relaxed">
                      Adiposidad relativa subcutánea (hacia abajo a la izquierda).
                    </p>
                  </div>

                  <div className="p-3 rounded-xl bg-sky-500/10 border border-sky-500/20">
                    <div className="flex justify-between items-center font-bold text-sky-600 dark:text-sky-300">
                      <span>Mesomorfia</span>
                      <span className="font-mono text-sm">
                        {results.somatotype?.meso ?? '—'}
                      </span>
                    </div>
                    <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-1 leading-relaxed">
                      Desarrollo músculo-esquelético relativo (hacia arriba).
                    </p>
                  </div>

                  <div className="p-3 rounded-xl bg-purple-500/10 border border-purple-500/20">
                    <div className="flex justify-between items-center font-bold text-purple-600 dark:text-purple-300">
                      <span>Ectomorfia</span>
                      <span className="font-mono text-sm">
                        {results.somatotype?.ecto ?? '—'}
                      </span>
                    </div>
                    <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-1 leading-relaxed">
                      Linealidad relativa respecto al peso (hacia abajo a la derecha).
                    </p>
                    <div className="mt-1.5 inline-flex items-center gap-1 px-2 py-0.5 rounded-lg bg-purple-500/10 border border-purple-500/20 text-[11px]">
                      <span className="font-mono font-semibold text-purple-700 dark:text-purple-300">
                        HWR: {results.somatotype?.hwr ?? '—'}
                      </span>
                      <IndicatorHelpButton
                        ariaLabel="Ayuda sobre Índice Ponderal (HWR)"
                        onClick={() =>
                          setActiveHelp({
                            key: 'hwr',
                            isMissing: results.somatotype?.hwr === undefined,
                          })
                        }
                      />
                    </div>
                  </div>
                </div>
              </div>
            </div>

            {/* Tabla ISAK agrupada, Notas y Profesional (visible en desktop siempre y en Resumen en móvil) */}
            <div
              className={`space-y-4 ${
                currentTab === 'summary' ? 'block' : 'hidden lg:block'
              }`}
            >
              <IsakVariablesTable
                finals={currentMeasurement.finals}
                previousFinals={previousMeasurement?.finals}
                previousDate={previousDateLabel}
                showHelp
                onOpenHelp={setActiveHelp}
              />

              {/* Notas de la consulta */}
              {measurementNotes && (
                <div className="glass-panel p-4 rounded-2xl border border-slate-200 dark:border-slate-800 space-y-1.5 text-xs">
                  <span className="text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400 block">
                    Notas de la Consulta
                  </span>
                  <p className="text-slate-700 dark:text-slate-300 leading-relaxed whitespace-pre-line break-words">
                    {measurementNotes}
                  </p>
                </div>
              )}

              {/* Pautas / Notas generales del profesional para el paciente */}
              {patientSharedNotes && (
                <div className="glass-panel p-4 rounded-2xl border border-brand-500/25 bg-brand-500/5 space-y-1.5 text-xs">
                  <span className="text-[11px] font-bold uppercase tracking-wider text-brand-700 dark:text-brand-300 flex items-center gap-1.5">
                    <FileText className="w-3.5 h-3.5 text-brand-500 dark:text-brand-400" />
                    <span>Pautas y Notas del Profesional</span>
                  </span>
                  <p className="text-slate-700 dark:text-slate-300 leading-relaxed whitespace-pre-line break-words">
                    {patientSharedNotes}
                  </p>
                </div>
              )}

              {/* Profesional evaluador */}
              {evaluator && (
                <div className="glass-panel p-3.5 rounded-2xl border border-slate-200 dark:border-slate-800 text-xs text-slate-500 dark:text-slate-400 flex items-center gap-3">
                  <div className="w-8 h-8 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 flex items-center justify-center shrink-0">
                    <Stethoscope className="w-4 h-4 text-brand-400" />
                  </div>
                  <div className="min-w-0">
                    <span className="text-[10px] text-slate-400 dark:text-slate-500 block">
                      Evaluado por:
                    </span>
                    <span className="font-bold text-slate-800 dark:text-slate-200 block truncate">
                      {evaluator.name}
                    </span>
                    {(evaluator.license || evaluator.phone) && (
                      <span className="text-[11px] text-slate-500 dark:text-slate-400 block truncate">
                        {[evaluator.license, evaluator.phone]
                          .filter(Boolean)
                          .join(' · ')}
                      </span>
                    )}
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      <IndicatorHelpSheet
        helpKey={activeHelp?.key ?? null}
        isMissing={activeHelp?.isMissing}
        contextNote={activeHelp?.contextNote}
        onClose={() => setActiveHelp(null)}
      />
    </div>
  );
};
