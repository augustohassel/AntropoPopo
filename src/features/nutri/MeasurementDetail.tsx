import React, { useEffect, useMemo, useState } from 'react';
import {
  ChevronLeft,
  Share2,
  Calendar,
  Trash2,
  Compass,
  Eye,
  History,
  PlusCircle,
  FileSpreadsheet,
  Pencil,
  FileText,
  LineChart,
  Lock,
  Check,
  X,
  AlertTriangle,
} from 'lucide-react';
import { FatResult, Measurement, Patient, ProfessionalProfile } from '../../types';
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
import { formatSomatotypeCategoryNote } from '../../domain/indicatorHelp';
import { ShareModal } from './ShareModal';
import { EditMeasurementModal } from './EditMeasurementModal';
import { deleteMeasurementFromDb, savePatientToDb } from '../../db';
import { generateCsvTemplate, downloadCsvFile } from '../../utils/csv';
import {
  normalizeNote,
  PRIVATE_NOTE_MAX_LENGTH,
  SHARED_NOTE_MAX_LENGTH,
  validateNoteLength,
} from '../../utils/notes';

const SECONDARY_ACTION_BTN_CLASS =
  'flex items-center gap-1.5 py-1.5 px-2.5 rounded-xl bg-slate-100/85 dark:bg-slate-800/80 border border-slate-300 dark:border-slate-700/60 font-semibold text-xs hover:bg-slate-200 dark:hover:bg-slate-700 transition-all whitespace-nowrap shrink-0';

interface FatMethodComparisonCardProps {
  title: string;
  result: FatResult;
  isPrimary: boolean;
  accent: 'brand' | 'sky';
}

const FatMethodComparisonCard: React.FC<FatMethodComparisonCardProps> = ({
  title,
  result,
  isPrimary,
  accent,
}) => (
  <div className="p-3 rounded-xl bg-white/90 dark:bg-slate-900/80 border border-slate-200 dark:border-slate-800/80 space-y-1">
    <div className="flex items-center justify-between gap-2 font-semibold">
      <div className="flex items-center gap-1.5 min-w-0">
        <span className="text-slate-900 dark:text-white truncate">{title}</span>
        {isPrimary && (
          <span
            className={`text-[9px] font-bold uppercase px-1.5 py-0.5 rounded shrink-0 ${
              accent === 'brand'
                ? 'bg-brand-500/15 text-brand-600 dark:text-brand-300'
                : 'bg-sky-500/15 text-sky-600 dark:text-sky-300'
            }`}
          >
            Principal
          </span>
        )}
      </div>
      <span
        className={`font-mono font-bold shrink-0 ${
          accent === 'brand' ? 'text-brand-400' : 'text-sky-400'
        }`}
      >
        {result.fatPct}%
      </span>
    </div>
    <div className="grid grid-cols-4 gap-1 text-[11px] text-slate-500 dark:text-slate-400 pt-1">
      <div>
        <span className="block text-slate-400 dark:text-slate-500">Grasa</span>
        <span className="font-mono text-slate-800 dark:text-slate-200">
          {result.fatKg} kg
        </span>
      </div>
      <div>
        <span className="block text-slate-400 dark:text-slate-500">Magra</span>
        <span className="font-mono text-slate-800 dark:text-slate-200">
          {result.leanKg} kg
        </span>
      </div>
      <div>
        <span className="block text-slate-400 dark:text-slate-500">FMI</span>
        <span className="font-mono text-slate-800 dark:text-slate-200">
          {result.fmi}
        </span>
      </div>
      <div>
        <span className="block text-slate-400 dark:text-slate-500">FFMI</span>
        <span className="font-mono text-slate-800 dark:text-slate-200">
          {result.ffmi}
        </span>
      </div>
    </div>
  </div>
);

interface MeasurementDetailProps {
  measurement: Measurement;
  patient: Patient;
  allPatientMeasurements: Measurement[];
  professional?: ProfessionalProfile;
  onBack: () => void;
  onDeleted: () => void;
  onPreviewAsPatient: () => void;
  onSelectMeasurement?: (measurementId: string) => void;
  onNewMeasurement?: () => void;
}

export const MeasurementDetail: React.FC<MeasurementDetailProps> = ({
  measurement,
  patient,
  allPatientMeasurements,
  professional,
  onBack,
  onDeleted,
  onPreviewAsPatient,
  onSelectMeasurement,
  onNewMeasurement,
}) => {
  const [isShareOpen, setIsShareOpen] = useState(false);
  const [isEditOpen, setIsEditOpen] = useState(false);
  const [isDeleting, setIsDeleting] = useState(false);
  const [viewMode, setViewMode] = useState<'detail' | 'evolution'>('detail');
  const [activeHelp, setActiveHelp] = useState<IndicatorHelpTrigger | null>(null);
  const [isEditingPatientNotes, setIsEditingPatientNotes] = useState(false);
  const [patientSharedNotesDraft, setPatientSharedNotesDraft] = useState(
    patient.sharedNotes ?? ''
  );
  const [patientPrivateNotesDraft, setPatientPrivateNotesDraft] = useState(
    patient.notes ?? ''
  );
  const [isSavingPatientNotes, setIsSavingPatientNotes] = useState(false);
  const [patientNotesSaveError, setPatientNotesSaveError] = useState<string | null>(null);

  useEffect(() => {
    setIsEditingPatientNotes(false);
    setPatientSharedNotesDraft(patient.sharedNotes ?? '');
    setPatientPrivateNotesDraft(patient.notes ?? '');
    setPatientNotesSaveError(null);
  }, [patient.id]);

  const chronological = useMemo(
    () => sortMeasurementsChronological(allPatientMeasurements),
    [allPatientMeasurements]
  );
  const sortedMeasurements = useMemo(
    () => [...chronological].reverse(),
    [chronological]
  );

  const { previous: previousMeasurement, index: controlIndex, total: totalControls } =
    getPreviousMeasurement(chronological, measurement.id);

  const results = computeResults(measurement.finals, patient, measurement.date);
  const previousResults = previousMeasurement
    ? computeResults(previousMeasurement.finals, patient, previousMeasurement.date)
    : undefined;

  const previousDateLabel = previousMeasurement
    ? formatMeasurementDateLabel(previousMeasurement, chronological)
    : undefined;

  const somatotypeTrajectory = getSomatotypeTrajectory(
    chronological,
    patient,
    measurement.id
  );

  const handleDelete = async () => {
    if (confirm('¿Estás seguro de que deseás eliminar esta medición?')) {
      setIsDeleting(true);
      try {
        await deleteMeasurementFromDb(measurement.id);
        onDeleted();
      } finally {
        setIsDeleting(false);
      }
    }
  };

  const chronologicalNumber = controlIndex >= 0 ? controlIndex + 1 : 1;

  const handleDownloadTemplate = () => {
    const csv = generateCsvTemplate(patient);
    const sanitizedName = patient.name
      .toLowerCase()
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .replace(/[^a-z0-9]/g, '-');
    downloadCsvFile(csv, `plantilla-controles-${sanitizedName}.csv`);
  };

  const patientSharedValidation = validateNoteLength(
    patientSharedNotesDraft,
    SHARED_NOTE_MAX_LENGTH,
    'Las pautas para el paciente'
  );
  const patientPrivateValidation = validateNoteLength(
    patientPrivateNotesDraft,
    PRIVATE_NOTE_MAX_LENGTH,
    'Las notas privadas'
  );
  const hasPatientNoteErrors =
    !patientSharedValidation.isValid || !patientPrivateValidation.isValid;

  const handleStartEditPatientNotes = () => {
    setPatientSharedNotesDraft(patient.sharedNotes ?? '');
    setPatientPrivateNotesDraft(patient.notes ?? '');
    setPatientNotesSaveError(null);
    setIsEditingPatientNotes(true);
  };

  const handleCancelEditPatientNotes = () => {
    setIsEditingPatientNotes(false);
    setPatientNotesSaveError(null);
  };

  const handleSavePatientNotes = async () => {
    if (hasPatientNoteErrors || isSavingPatientNotes) return;
    setIsSavingPatientNotes(true);
    setPatientNotesSaveError(null);
    try {
      const updatedPatient: Patient = {
        ...patient,
        updatedAt: Date.now(),
      };
      const normalizedShared = normalizeNote(patientSharedNotesDraft);
      const normalizedPrivate = normalizeNote(patientPrivateNotesDraft);

      if (normalizedShared !== undefined) {
        updatedPatient.sharedNotes = normalizedShared;
      } else {
        delete updatedPatient.sharedNotes;
      }

      if (normalizedPrivate !== undefined) {
        updatedPatient.notes = normalizedPrivate;
      } else {
        delete updatedPatient.notes;
      }

      await savePatientToDb(updatedPatient);
      setIsEditingPatientNotes(false);
    } catch (err) {
      setPatientNotesSaveError(
        err instanceof Error ? err.message : 'No se pudieron guardar las notas del paciente.'
      );
    } finally {
      setIsSavingPatientNotes(false);
    }
  };

  const measVisibleNotes = normalizeNote(measurement.notes);
  const measPrivateNotes = normalizeNote(measurement.privateNotes);
  const patientVisibleNotes = normalizeNote(patient.sharedNotes);
  const patientPrivateNotes = normalizeNote(patient.notes);

  return (
    <div className="px-3 pt-3 pb-32 sm:px-6 sm:pt-6 lg:pb-12 space-y-4 w-full animate-fade-up">
      {/* Barra superior de navegación y acciones */}
      <div className="flex items-center justify-between gap-2 overflow-x-auto scrollbar-none py-1">
        <button
          onClick={onBack}
          className="flex items-center gap-1 text-xs font-semibold text-slate-500 dark:text-slate-400 hover:text-slate-950 dark:hover:text-white px-2 py-1.5 rounded-lg hover:bg-slate-200 dark:hover:bg-slate-800 transition-colors shrink-0 whitespace-nowrap"
        >
          <ChevronLeft className="w-4 h-4" />
          <span>Pacientes</span>
        </button>

        <div className="flex items-center gap-1.5 shrink-0">
          <button
            onClick={handleDownloadTemplate}
            className={`${SECONDARY_ACTION_BTN_CLASS} text-slate-700 dark:text-slate-300 hover:text-slate-950 dark:hover:text-white`}
            title="Descargar plantilla CSV de controles con datos de este paciente"
          >
            <FileSpreadsheet className="w-3.5 h-3.5 text-emerald-400" />
            <span className="hidden md:inline">Plantilla CSV</span>
          </button>
          {onNewMeasurement && (
            <button
              onClick={onNewMeasurement}
              className={`${SECONDARY_ACTION_BTN_CLASS} text-brand-600 dark:text-brand-300 hover:text-brand-700 dark:hover:text-brand-200`}
              title="Cargar una nueva medición para este paciente"
            >
              <PlusCircle className="w-3.5 h-3.5 text-brand-400" />
              <span className="hidden md:inline">Nueva</span>
            </button>
          )}
          <button
            onClick={onPreviewAsPatient}
            className={`${SECONDARY_ACTION_BTN_CLASS} text-slate-800 dark:text-slate-200 hover:text-slate-950 dark:hover:text-white`}
            title="Previsualizar cómo verá el informe el paciente"
          >
            <Eye className="w-3.5 h-3.5 text-brand-400" />
            <span className="hidden md:inline">Ver como paciente</span>
          </button>
          <button
            onClick={() => setIsEditOpen(true)}
            className={`${SECONDARY_ACTION_BTN_CLASS} text-slate-800 dark:text-slate-200 hover:text-slate-950 dark:hover:text-white`}
            title="Editar variables, fecha o notas de esta medición"
          >
            <Pencil className="w-3.5 h-3.5 text-amber-400" />
            <span className="hidden md:inline">Editar</span>
          </button>
          <button
            onClick={() => setIsShareOpen(true)}
            className="flex items-center gap-1.5 py-1.5 px-3 rounded-xl bg-brand-500 text-slate-950 font-bold text-xs hover:bg-brand-400 shadow-md shadow-brand-500/20 transition-all whitespace-nowrap shrink-0"
          >
            <Share2 className="w-3.5 h-3.5" />
            <span>Compartir</span>
          </button>
          <button
            onClick={handleDelete}
            disabled={isDeleting}
            className="p-1.5 rounded-xl text-slate-400 dark:text-slate-500 hover:text-rose-400 hover:bg-rose-500/10 transition-colors shrink-0"
            title="Eliminar medición"
          >
            <Trash2 className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* Selector de Vista: Detalle vs Evolución */}
      <div className="grid grid-cols-2 p-1 bg-white/90 dark:bg-slate-900/90 rounded-2xl border border-slate-200 dark:border-slate-800 max-w-md mx-auto sm:max-w-none">
        <button
          type="button"
          onClick={() => setViewMode('detail')}
          className={`py-2 text-xs font-semibold rounded-xl transition-all flex items-center justify-center gap-1.5 ${
            viewMode === 'detail'
              ? 'bg-slate-100 dark:bg-slate-800 text-slate-900 dark:text-white shadow-sm border border-slate-300 dark:border-slate-700/60 font-bold'
              : 'text-slate-500 dark:text-slate-400 hover:text-slate-950 dark:hover:text-white'
          }`}
        >
          <FileText className="w-3.5 h-3.5 text-brand-400" />
          <span>Detalle</span>
        </button>
        <button
          type="button"
          onClick={() => setViewMode('evolution')}
          className={`py-2 text-xs font-semibold rounded-xl transition-all flex items-center justify-center gap-1.5 ${
            viewMode === 'evolution'
              ? 'bg-brand-500 text-slate-950 font-bold shadow-md shadow-brand-500/20'
              : 'text-slate-500 dark:text-slate-400 hover:text-slate-950 dark:hover:text-white'
          }`}
        >
          <LineChart className="w-3.5 h-3.5" />
          <span>Evolución</span>
        </button>
      </div>

      {viewMode === 'evolution' ? (
        <div className="space-y-4">
          <div className="glass-panel p-4 rounded-2xl border border-slate-200 dark:border-slate-800 flex items-center justify-between gap-2">
            <div>
              <span className="text-[10px] font-bold uppercase tracking-wider text-brand-400">
                Historial y Evolución · {allPatientMeasurements.length}{' '}
                {allPatientMeasurements.length === 1 ? 'consulta' : 'consultas'}
              </span>
              <h2 className="text-xl font-bold text-slate-900 dark:text-white">
                {patient.name}
              </h2>
            </div>
            {professional && (
              <span className="text-[11px] text-slate-500 dark:text-slate-400">
                Nutri:{' '}
                <strong className="text-slate-700 dark:text-slate-300">
                  {professional.name}
                </strong>
              </span>
            )}
          </div>

          <EvolutionReport
            measurements={chronological}
            patient={patient}
            onNewMeasurement={onNewMeasurement}
            showHelp
          />
        </div>
      ) : (
        <>
          {/* Encabezado del informe con selector de historial */}
          <div className="glass-panel p-4 rounded-2xl border border-slate-200 dark:border-slate-800 space-y-3">
            <div className="flex items-center justify-between gap-2">
              <div className="min-w-0">
                <span className="text-[10px] font-bold uppercase tracking-wider text-brand-400">
                  Informe ISAK Nivel 1 · Medición #{chronologicalNumber} de{' '}
                  {sortedMeasurements.length}
                </span>
                <h2 className="text-xl font-bold text-slate-900 dark:text-white truncate">
                  {patient.name}
                </h2>
              </div>
              <div className="text-right shrink-0">
                <span className="text-xs font-mono font-bold text-slate-900 dark:text-white flex items-center gap-1 justify-end">
                  <Calendar className="w-3 h-3 text-slate-500 dark:text-slate-400" />
                  {formatMeasurementDateLabel(measurement, chronological)}
                </span>
                <span className="text-[11px] text-slate-500 dark:text-slate-400 block">
                  Edad: {results.ageYears} años
                </span>
              </div>
            </div>

            {/* Selector de historial de mediciones del paciente */}
            {sortedMeasurements.length > 1 && onSelectMeasurement && (
              <div className="pt-2.5 border-t border-slate-200 dark:border-slate-800/80 space-y-1.5">
                <span className="text-[10px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400 flex items-center gap-1">
                  <History className="w-3 h-3 text-brand-400" />
                  <span>
                    Historial de Mediciones ({sortedMeasurements.length})
                  </span>
                </span>
                <div className="flex items-center gap-1.5 overflow-x-auto pb-1 scrollbar-none">
                  {sortedMeasurements.map((m, idx) => {
                    const isSelected = m.id === measurement.id;
                    const num = sortedMeasurements.length - idx;
                    const mRes = computeResults(m.finals, patient, m.date);

                    return (
                      <button
                        key={m.id}
                        type="button"
                        onClick={() => onSelectMeasurement(m.id)}
                        className={`px-3 py-1.5 rounded-xl text-xs font-mono shrink-0 transition-all text-left border ${
                          isSelected
                            ? 'bg-brand-500 text-slate-950 font-bold border-brand-400 shadow-md shadow-brand-500/25'
                            : 'bg-white/90 dark:bg-slate-900/90 text-slate-700 dark:text-slate-300 border-slate-200 dark:border-slate-800 hover:border-slate-300 dark:hover:border-slate-700 hover:text-slate-950 dark:hover:text-white'
                        }`}
                      >
                        <div className="flex items-center gap-1.5">
                          <span
                            className={`text-[10px] px-1 rounded ${
                              isSelected
                                ? 'bg-slate-950/20 text-slate-950 font-bold'
                                : 'bg-slate-100 dark:bg-slate-800 text-brand-600 dark:text-brand-300'
                            }`}
                          >
                            #{num}
                          </span>
                          <span>{formatMeasurementDateLabel(m, chronological)}</span>
                        </div>
                        <div
                          className={`text-[10px] mt-0.5 ${
                            isSelected
                              ? 'text-slate-900 font-semibold'
                              : 'text-slate-500 dark:text-slate-400'
                          }`}
                        >
                          {mRes.weight !== undefined ? `${mRes.weight} kg` : '—'} ·{' '}
                          {mRes.primaryFat?.fatPct !== undefined
                            ? `${mRes.primaryFat.fatPct}%`
                            : '—'}
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>
            )}

            {professional && (
              <div className="pt-2 border-t border-slate-200 dark:border-slate-800/60 text-[11px] text-slate-500 dark:text-slate-400 flex items-center justify-between">
                <span>
                  Evaluado por:{' '}
                  <strong className="text-slate-700 dark:text-slate-300">
                    {professional.name}
                  </strong>
                </span>
                {professional.license && <span>{professional.license}</span>}
              </div>
            )}
          </div>

          {/* Grilla responsive desktop a 2 columnas */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
            {/* Columna Izquierda (6/12 en desktop): Resumen Enriquecido, Comparativa de Métodos y Perfil 8 Pliegues */}
            <div className="lg:col-span-6 space-y-4">
              <MeasurementSummaryCards
                results={results}
                previousResults={previousResults}
                previousDate={previousDateLabel}
                currentDate={measurement.date}
                controlIndex={controlIndex}
                totalControls={totalControls}
                showHelp
                onOpenHelp={setActiveHelp}
              />

              {/* Comparativa Exclusiva del Profesional: Withers vs. Durnin & Womersley */}
              {(results.withers || results.dw) && (
                <div className="glass-panel p-4 rounded-2xl border border-slate-200 dark:border-slate-800 space-y-3">
                  <div className="flex items-center justify-between gap-2">
                    <h3 className="text-xs font-bold uppercase tracking-wider text-slate-700 dark:text-slate-300">
                      Comparativa de Métodos (Profesional)
                    </h3>
                    <IndicatorHelpButton
                      ariaLabel="Ayuda sobre métodos de estimación de grasa corporal"
                      onClick={() =>
                        setActiveHelp({
                          key: 'bodyFat',
                          isMissing: !results.primaryFat,
                        })
                      }
                    />
                  </div>

                  <div className="space-y-2 text-xs">
                    {results.withers && (
                      <FatMethodComparisonCard
                        title="Withers et al. (1987) — Atletas"
                        result={results.withers}
                        isPrimary={results.primaryFat?.method === 'WITHERS'}
                        accent="brand"
                      />
                    )}

                    {results.dw && (
                      <FatMethodComparisonCard
                        title="Durnin & Womersley (1974)"
                        result={results.dw}
                        isPrimary={results.primaryFat?.method === 'DW'}
                        accent="sky"
                      />
                    )}
                  </div>
                </div>
              )}

              <SkinfoldProfileCard
                finals={measurement.finals}
                previousFinals={previousMeasurement?.finals}
                previousDate={previousDateLabel}
                distribution={results.skinfoldDistribution}
                showHelp
                onOpenHelp={setActiveHelp}
              />
            </div>

            {/* Columna Derecha (6/12 en desktop): Somatocarta Cronológica, Tabla ISAK con Tomas y Notas */}
            <div className="lg:col-span-6 space-y-4">
              {/* Somatotipo de Heath & Carter y Somatocarta */}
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

              {/* Tabla detallada de variables ISAK agrupada (con Tomas T1/T2/T3, Anterior y Δ) */}
              <IsakVariablesTable
                finals={measurement.finals}
                previousFinals={previousMeasurement?.finals}
                previousDate={previousDateLabel}
                takes={measurement.takes}
                showTakesColumn
                onEditVariables={() => setIsEditOpen(true)}
                showHelp
                onOpenHelp={setActiveHelp}
                title="Variables Antropométricas Cargadas (ISAK Nivel 1)"
              />

              {/* Notas de la Consulta (Medición actual) */}
              <div className="glass-panel p-4 rounded-2xl border border-slate-200 dark:border-slate-800 space-y-3 text-xs">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                    Notas de la Consulta
                  </span>
                  <button
                    type="button"
                    onClick={() => setIsEditOpen(true)}
                    className="inline-flex items-center gap-1 text-[11px] font-semibold text-brand-600 dark:text-brand-400 hover:text-brand-700 dark:hover:text-brand-300 px-2 py-0.5 rounded-lg hover:bg-brand-500/10 transition-colors"
                  >
                    <Pencil className="w-3 h-3" />
                    <span>{measVisibleNotes || measPrivateNotes ? 'Editar' : 'Agregar'}</span>
                  </button>
                </div>

                {!measVisibleNotes && !measPrivateNotes ? (
                  <p className="text-slate-400 dark:text-slate-500 italic">
                    Sin notas cargadas para esta medición.
                  </p>
                ) : (
                  <div className="space-y-2.5">
                    {measVisibleNotes && (
                      <div className="p-3 rounded-xl bg-brand-500/5 border border-brand-500/20 space-y-1">
                        <span className="inline-flex items-center gap-1 text-[10px] font-semibold text-brand-700 dark:text-brand-300">
                          <Eye className="w-3 h-3" />
                          <span>Visible para el paciente</span>
                        </span>
                        <p className="text-slate-700 dark:text-slate-300 leading-relaxed whitespace-pre-line break-words">
                          {measVisibleNotes}
                        </p>
                      </div>
                    )}
                    {measPrivateNotes && (
                      <div className="p-3 rounded-xl bg-amber-500/5 border border-amber-500/25 space-y-1">
                        <span className="inline-flex items-center gap-1 text-[10px] font-semibold text-amber-700 dark:text-amber-300">
                          <Lock className="w-3 h-3" />
                          <span>Privada · solo profesional</span>
                        </span>
                        <p className="text-slate-700 dark:text-slate-300 leading-relaxed whitespace-pre-line break-words">
                          {measPrivateNotes}
                        </p>
                      </div>
                    )}
                  </div>
                )}
              </div>

              {/* Notas Generales del Paciente (con edición inline directa durante la consulta) */}
              <div className="glass-panel p-4 rounded-2xl border border-slate-200 dark:border-slate-800 space-y-3 text-xs">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                    Notas Generales del Paciente
                  </span>
                  {!isEditingPatientNotes && (
                    <button
                      type="button"
                      onClick={handleStartEditPatientNotes}
                      className="inline-flex items-center gap-1 text-[11px] font-semibold text-brand-600 dark:text-brand-400 hover:text-brand-700 dark:hover:text-brand-300 px-2 py-0.5 rounded-lg hover:bg-brand-500/10 transition-colors"
                    >
                      <Pencil className="w-3 h-3" />
                      <span>
                        {patientVisibleNotes || patientPrivateNotes ? 'Editar' : 'Agregar'}
                      </span>
                    </button>
                  )}
                </div>

                {isEditingPatientNotes ? (
                  <div className="space-y-3">
                    <div>
                      <div className="flex items-center justify-between gap-2 mb-1">
                        <label className="text-xs font-semibold text-slate-700 dark:text-slate-300 flex items-center gap-1.5 flex-wrap">
                          <Eye className="w-3.5 h-3.5 text-brand-500 dark:text-brand-400" />
                          <span>Pautas / Notas Generales</span>
                          <span className="text-[10px] font-semibold px-1.5 py-0.5 rounded-full bg-brand-500/15 text-brand-700 dark:text-brand-300 border border-brand-500/25">
                            Visible para el paciente
                          </span>
                        </label>
                        <span
                          className={`text-[10px] font-mono shrink-0 ${
                            patientSharedValidation.isValid
                              ? 'text-slate-400 dark:text-slate-500'
                              : 'text-rose-500 dark:text-rose-400 font-bold'
                          }`}
                        >
                          {patientSharedValidation.length}/{SHARED_NOTE_MAX_LENGTH}
                        </span>
                      </div>
                      <textarea
                        rows={3}
                        value={patientSharedNotesDraft}
                        onChange={(e) => setPatientSharedNotesDraft(e.target.value)}
                        placeholder="Objetivos de la etapa, recomendaciones generales, avisos..."
                        className={`w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-950 border text-xs text-slate-900 dark:text-white placeholder-slate-400 dark:placeholder-slate-500 focus:outline-none ${
                          patientSharedValidation.isValid
                            ? 'border-slate-200 dark:border-slate-800 focus:border-brand-500'
                            : 'border-rose-500 focus:border-rose-500'
                        }`}
                      />
                      {!patientSharedValidation.isValid && (
                        <p className="text-[11px] text-rose-500 dark:text-rose-400 mt-1 flex items-center gap-1">
                          <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
                          <span>{patientSharedValidation.error}</span>
                        </p>
                      )}
                    </div>

                    <div>
                      <div className="flex items-center justify-between gap-2 mb-1">
                        <label className="text-xs font-semibold text-slate-700 dark:text-slate-300 flex items-center gap-1.5 flex-wrap">
                          <Lock className="w-3.5 h-3.5 text-amber-500 dark:text-amber-400" />
                          <span>Notas Privadas del Consultorio</span>
                          <span className="text-[10px] font-semibold px-1.5 py-0.5 rounded-full bg-amber-500/15 text-amber-700 dark:text-amber-300 border border-amber-500/25">
                            Privada · solo profesional
                          </span>
                        </label>
                        <span
                          className={`text-[10px] font-mono shrink-0 ${
                            patientPrivateValidation.isValid
                              ? 'text-slate-400 dark:text-slate-500'
                              : 'text-rose-500 dark:text-rose-400 font-bold'
                          }`}
                        >
                          {patientPrivateValidation.length}/{PRIVATE_NOTE_MAX_LENGTH}
                        </span>
                      </div>
                      <textarea
                        rows={3}
                        value={patientPrivateNotesDraft}
                        onChange={(e) => setPatientPrivateNotesDraft(e.target.value)}
                        placeholder="Observaciones internas del consultorio (nunca visibles para el paciente)..."
                        className={`w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-950 border text-xs text-slate-900 dark:text-white placeholder-slate-400 dark:placeholder-slate-500 focus:outline-none ${
                          patientPrivateValidation.isValid
                            ? 'border-slate-200 dark:border-slate-800 focus:border-brand-500'
                            : 'border-rose-500 focus:border-rose-500'
                        }`}
                      />
                      {!patientPrivateValidation.isValid && (
                        <p className="text-[11px] text-rose-500 dark:text-rose-400 mt-1 flex items-center gap-1">
                          <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
                          <span>{patientPrivateValidation.error}</span>
                        </p>
                      )}
                    </div>

                    {patientNotesSaveError && (
                      <div className="p-2.5 rounded-xl bg-rose-500/10 border border-rose-500/30 flex items-center gap-2 text-rose-600 dark:text-rose-300 text-[11px]">
                        <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
                        <span>{patientNotesSaveError}</span>
                      </div>
                    )}

                    <div className="flex items-center justify-end gap-2 pt-1">
                      <button
                        type="button"
                        onClick={handleCancelEditPatientNotes}
                        disabled={isSavingPatientNotes}
                        className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-600 dark:text-slate-300 font-semibold transition-colors"
                      >
                        <X className="w-3.5 h-3.5" />
                        <span>Cancelar</span>
                      </button>
                      <button
                        type="button"
                        onClick={handleSavePatientNotes}
                        disabled={hasPatientNoteErrors || isSavingPatientNotes}
                        className="inline-flex items-center gap-1 px-3.5 py-1.5 rounded-xl bg-brand-500 hover:bg-brand-400 text-slate-950 font-bold disabled:opacity-40 shadow-sm shadow-brand-500/20 transition-all"
                      >
                        <Check className="w-3.5 h-3.5" />
                        <span>{isSavingPatientNotes ? 'Guardando...' : 'Guardar notas'}</span>
                      </button>
                    </div>
                  </div>
                ) : !patientVisibleNotes && !patientPrivateNotes ? (
                  <p className="text-slate-400 dark:text-slate-500 italic">
                    Sin pautas generales ni notas privadas cargadas para este paciente.
                  </p>
                ) : (
                  <div className="space-y-2.5">
                    {patientVisibleNotes && (
                      <div className="p-3 rounded-xl bg-brand-500/5 border border-brand-500/20 space-y-1">
                        <span className="inline-flex items-center gap-1 text-[10px] font-semibold text-brand-700 dark:text-brand-300">
                          <Eye className="w-3 h-3" />
                          <span>Visible para el paciente</span>
                        </span>
                        <p className="text-slate-700 dark:text-slate-300 leading-relaxed whitespace-pre-line break-words">
                          {patientVisibleNotes}
                        </p>
                      </div>
                    )}
                    {patientPrivateNotes && (
                      <div className="p-3 rounded-xl bg-amber-500/5 border border-amber-500/25 space-y-1">
                        <span className="inline-flex items-center gap-1 text-[10px] font-semibold text-amber-700 dark:text-amber-300">
                          <Lock className="w-3 h-3" />
                          <span>Privada · solo profesional</span>
                        </span>
                        <p className="text-slate-700 dark:text-slate-300 leading-relaxed whitespace-pre-line break-words">
                          {patientPrivateNotes}
                        </p>
                      </div>
                    )}
                  </div>
                )}
              </div>
            </div>
          </div>
        </>
      )}

      {/* Modal para editar medición */}
      <EditMeasurementModal
        isOpen={isEditOpen}
        onClose={() => setIsEditOpen(false)}
        measurement={measurement}
        patient={patient}
      />

      {/* Modal para compartir enlace cifrado */}
      <ShareModal
        isOpen={isShareOpen}
        onClose={() => setIsShareOpen(false)}
        patient={patient}
        measurements={allPatientMeasurements}
        professional={professional}
      />

      <IndicatorHelpSheet
        helpKey={activeHelp?.key ?? null}
        isMissing={activeHelp?.isMissing}
        contextNote={activeHelp?.contextNote}
        onClose={() => setActiveHelp(null)}
      />
    </div>
  );
};
