import React, { useState } from 'react';
import {
  ChevronLeft,
  Share2,
  Calendar,
  Weight,
  Flame,
  Trash2,
  Compass,
  Eye,
  History,
  PlusCircle,
  FileSpreadsheet,
  Pencil,
  FileText,
  LineChart,
} from 'lucide-react';
import { Measurement, Patient, ProfessionalProfile, Somatotype } from '../../types';
import { computeResults, formatMeasurementDateLabel } from '../../utils/calculator';
import { Somatochart } from '../../components/common/Somatochart';
import { EvolutionReport } from '../../components/common/EvolutionReport';
import { ShareModal } from './ShareModal';
import { EditMeasurementModal } from './EditMeasurementModal';
import { VARIABLES } from '../../domain/variables';
import { deleteMeasurementFromDb } from '../../db';
import { generateCsvTemplate, downloadCsvFile } from '../../utils/csv';

const SECONDARY_ACTION_BTN_CLASS =
  'flex items-center gap-1.5 py-1.5 px-2.5 rounded-xl bg-slate-100/85 dark:bg-slate-800/80 border border-slate-300 dark:border-slate-700/60 font-semibold text-xs hover:bg-slate-200 dark:hover:bg-slate-700 transition-all whitespace-nowrap shrink-0';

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

  const sortedMeasurements = [...allPatientMeasurements].sort(
    (a, b) =>
      new Date(b.date).getTime() - new Date(a.date).getTime() ||
      b.createdAt - a.createdAt
  );

  const results = computeResults(measurement.finals, patient, measurement.date);

  // Somatotipos previos para la trayectoria en la somatocarta
  const previousSomatotypes = sortedMeasurements
    .filter(
      (m) =>
        m.id !== measurement.id &&
        (new Date(m.date).getTime() < new Date(measurement.date).getTime() ||
          (m.date === measurement.date && m.createdAt < measurement.createdAt))
    )
    .reverse()
    .map((m) => computeResults(m.finals, patient, m.date).somatotype)
    .filter(Boolean) as Somatotype[];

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

  const currentIdx = sortedMeasurements.findIndex((m) => m.id === measurement.id);
  const chronologicalNumber =
    currentIdx >= 0 ? sortedMeasurements.length - currentIdx : 1;

  const handleDownloadTemplate = () => {
    const csv = generateCsvTemplate(patient);
    const sanitizedName = patient.name
      .toLowerCase()
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .replace(/[^a-z0-9]/g, '-');
    downloadCsvFile(csv, `plantilla-controles-${sanitizedName}.csv`);
  };

  return (
    <div className="px-3 pt-3 pb-32 sm:px-6 sm:pt-6 sm:pb-32 space-y-4 w-full animate-fade-up">
      {/* Barra superior de navegación */}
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
          <div className="glass-panel p-4 rounded-2xl border border-slate-200 dark:border-slate-800 flex items-center justify-between">
            <div>
              <span className="text-[10px] font-bold uppercase tracking-wider text-brand-400">
                Historial y Evolución · {allPatientMeasurements.length}{' '}
                {allPatientMeasurements.length === 1 ? 'consulta' : 'consultas'}
              </span>
              <h2 className="text-xl font-bold text-slate-900 dark:text-white">{patient.name}</h2>
            </div>
            {professional && (
              <span className="text-[11px] text-slate-500 dark:text-slate-400">
                Nutri: <strong className="text-slate-700 dark:text-slate-300">{professional.name}</strong>
              </span>
            )}
          </div>

          <EvolutionReport
            measurements={allPatientMeasurements}
            patient={patient}
            onNewMeasurement={onNewMeasurement}
          />
        </div>
      ) : (
        <>
          {/* Encabezado del informe con selector de historial */}
          <div className="glass-panel p-4 rounded-2xl border border-slate-200 dark:border-slate-800 space-y-3">
        <div className="flex items-center justify-between">
          <div>
            <span className="text-[10px] font-bold uppercase tracking-wider text-brand-400">
              Informe ISAK Nivel 1 · Medición #{chronologicalNumber} de{' '}
              {sortedMeasurements.length}
            </span>
            <h2 className="text-xl font-bold text-slate-900 dark:text-white">{patient.name}</h2>
          </div>
          <div className="text-right">
            <span className="text-xs font-mono font-bold text-slate-900 dark:text-white flex items-center gap-1 justify-end">
              <Calendar className="w-3 h-3 text-slate-500 dark:text-slate-400" />
              {formatMeasurementDateLabel(measurement, sortedMeasurements)}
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
                      <span>{formatMeasurementDateLabel(m, sortedMeasurements)}</span>
                    </div>
                    <div
                      className={`text-[10px] mt-0.5 ${
                        isSelected ? 'text-slate-900 font-semibold' : 'text-slate-500 dark:text-slate-400'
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
              <strong className="text-slate-700 dark:text-slate-300">{professional.name}</strong>
            </span>
            {professional.license && <span>{professional.license}</span>}
          </div>
        )}
      </div>

      {/* Grilla responsive desktop a 2 columnas */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        {/* Columna Izquierda (5/12 en desktop): Métricas, Somatocarta y Composición */}
        <div className="lg:col-span-5 space-y-4">
          {/* Métricas destacadas en tarjetas */}
          <div className="grid grid-cols-2 gap-3">
            <div className="glass-panel p-3.5 rounded-2xl border border-slate-200 dark:border-slate-800 space-y-1">
              <span className="text-[11px] font-semibold text-slate-500 dark:text-slate-400 flex items-center gap-1">
                <Weight className="w-3.5 h-3.5 text-brand-400" /> Peso Corporal
              </span>
              <div className="flex items-baseline gap-1">
                <span className="text-2xl font-bold font-mono text-slate-900 dark:text-white">
                  {results.weight ?? '—'}
                </span>
                <span className="text-xs text-slate-500 dark:text-slate-400 font-semibold">kg</span>
              </div>
              <span className="text-[11px] text-slate-400 dark:text-slate-500 block">
                Talla: {results.height} cm · IMC: {results.bmi ?? '—'}
              </span>
            </div>

            <div className="glass-panel p-3.5 rounded-2xl border border-slate-200 dark:border-slate-800 space-y-1">
              <span className="text-[11px] font-semibold text-slate-500 dark:text-slate-400 flex items-center gap-1">
                <Flame className="w-3.5 h-3.5 text-rose-400" /> % Graso ({results.primaryFat?.method})
              </span>
              <div className="flex items-baseline gap-1">
                <span className="text-2xl font-bold font-mono text-rose-400">
                  {results.primaryFat?.fatPct ?? '—'}
                </span>
                <span className="text-xs text-rose-400/80 font-semibold">%</span>
              </div>
              <span className="text-[11px] text-slate-400 dark:text-slate-500 block">
                Grasa: {results.primaryFat?.fatKg} kg · Magra: {results.primaryFat?.leanKg} kg
              </span>
            </div>
          </div>

          {/* Somatotipo de Heath & Carter y Somatocarta */}
          <div className="glass-panel p-4 rounded-2xl border border-slate-200 dark:border-slate-800 space-y-3">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Compass className="w-4 h-4 text-brand-400" />
                <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                  Somatotipo de Heath & Carter (1990)
                </h3>
              </div>
              <span className="text-xs font-semibold px-2 py-0.5 rounded-full bg-slate-100 dark:bg-slate-800 text-brand-600 dark:text-brand-300">
                {results.somatotype?.category ?? 'Central'}
              </span>
            </div>

            <Somatochart
              current={results.somatotype}
              previous={previousSomatotypes}
              size={300}
            />
          </div>

          {/* Comparativa de Métodos y Composición Corporal */}
          <div className="glass-panel p-4 rounded-2xl border border-slate-200 dark:border-slate-800 space-y-3">
            <h3 className="text-xs font-bold uppercase tracking-wider text-slate-700 dark:text-slate-300">
              Composición Corporal e Índices
            </h3>

            <div className="space-y-2 text-xs">
              {/* Withers */}
              {results.withers && (
                <div className="p-3 rounded-xl bg-white/90 dark:bg-slate-900/80 border border-slate-200 dark:border-slate-800/80 space-y-1">
                  <div className="flex items-center justify-between font-semibold">
                    <span className="text-slate-900 dark:text-white">Withers et al. (1987) — Atletas</span>
                    <span className="text-brand-400 font-mono font-bold">
                      {results.withers.fatPct}%
                    </span>
                  </div>
                  <div className="grid grid-cols-4 gap-1 text-[11px] text-slate-500 dark:text-slate-400 pt-1">
                    <div>
                      <span className="block text-slate-400 dark:text-slate-500">Grasa</span>
                      <span className="font-mono text-slate-800 dark:text-slate-200">{results.withers.fatKg} kg</span>
                    </div>
                    <div>
                      <span className="block text-slate-400 dark:text-slate-500">Magra</span>
                      <span className="font-mono text-slate-800 dark:text-slate-200">{results.withers.leanKg} kg</span>
                    </div>
                    <div>
                      <span className="block text-slate-400 dark:text-slate-500">FMI</span>
                      <span className="font-mono text-slate-800 dark:text-slate-200">{results.withers.fmi}</span>
                    </div>
                    <div>
                      <span className="block text-slate-400 dark:text-slate-500">FFMI</span>
                      <span className="font-mono text-slate-800 dark:text-slate-200">{results.withers.ffmi}</span>
                    </div>
                  </div>
                </div>
              )}

              {/* Durnin & Womersley */}
              {results.dw && (
                <div className="p-3 rounded-xl bg-white/90 dark:bg-slate-900/80 border border-slate-200 dark:border-slate-800/80 space-y-1">
                  <div className="flex items-center justify-between font-semibold">
                    <span className="text-slate-900 dark:text-white">Durnin & Womersley (1974)</span>
                    <span className="text-sky-400 font-mono font-bold">
                      {results.dw.fatPct}%
                    </span>
                  </div>
                  <div className="grid grid-cols-4 gap-1 text-[11px] text-slate-500 dark:text-slate-400 pt-1">
                    <div>
                      <span className="block text-slate-400 dark:text-slate-500">Grasa</span>
                      <span className="font-mono text-slate-800 dark:text-slate-200">{results.dw.fatKg} kg</span>
                    </div>
                    <div>
                      <span className="block text-slate-400 dark:text-slate-500">Magra</span>
                      <span className="font-mono text-slate-800 dark:text-slate-200">{results.dw.leanKg} kg</span>
                    </div>
                    <div>
                      <span className="block text-slate-400 dark:text-slate-500">FMI</span>
                      <span className="font-mono text-slate-800 dark:text-slate-200">{results.dw.fmi}</span>
                    </div>
                    <div>
                      <span className="block text-slate-400 dark:text-slate-500">FFMI</span>
                      <span className="font-mono text-slate-800 dark:text-slate-200">{results.dw.ffmi}</span>
                    </div>
                  </div>
                </div>
              )}

              {/* Otros índices */}
              <div className="grid grid-cols-3 gap-2 pt-1 text-[11px]">
                <div className="p-2.5 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800">
                  <span className="text-slate-400 dark:text-slate-500 block">Suma 6 Pliegues</span>
                  <span className="font-mono font-bold text-slate-900 dark:text-white text-xs">
                    {results.sum6 ? `${results.sum6} mm` : '—'}
                  </span>
                </div>

                <div className="p-2.5 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800">
                  <span className="text-slate-400 dark:text-slate-500 block">Índice Cint/Cad</span>
                  <span className="font-mono font-bold text-slate-900 dark:text-white text-xs">
                    {results.waistHipRatio ?? '—'}
                  </span>
                </div>

                <div className="p-2.5 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800">
                  <span className="text-slate-400 dark:text-slate-500 block">Área Musc. Brazo</span>
                  <span className="font-mono font-bold text-slate-900 dark:text-white text-xs">
                    {results.armMuscleArea ? `${results.armMuscleArea} cm²` : '—'}
                  </span>
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Columna Derecha (7/12 en desktop): Variables ISAK completas y Notas */}
        <div className="lg:col-span-7 space-y-4">
          {/* Tabla detallada de variables ISAK */}
          <div className="glass-panel p-4 rounded-2xl border border-slate-200 dark:border-slate-800 space-y-3">
            <div className="flex items-center justify-between">
              <h3 className="text-xs font-bold uppercase tracking-wider text-slate-700 dark:text-slate-300">
                Variables Antropométricas Cargadas
              </h3>
              <button
                type="button"
                onClick={() => setIsEditOpen(true)}
                className="flex items-center gap-1 text-[11px] text-amber-500 dark:text-amber-400 hover:text-amber-600 dark:hover:text-amber-300 font-semibold px-2 py-0.5 rounded-lg hover:bg-amber-400/10 transition-colors"
                title="Editar valores de las variables"
              >
                <Pencil className="w-3 h-3" />
                <span>Editar variables</span>
              </button>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead>
                  <tr className="border-b border-slate-200 dark:border-slate-800 text-[11px] text-slate-400 dark:text-slate-500">
                    <th className="pb-2 font-semibold">Variable</th>
                    <th className="pb-2 font-semibold text-right">Tomas (T1 / T2 / T3)</th>
                    <th className="pb-2 font-semibold text-right">Valor Final</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200 dark:divide-slate-800/50">
                  {VARIABLES.map((v) => {
                    const finalVal = measurement.finals[v.key];
                    if (finalVal === undefined) return null;

                    const rawTakes = (measurement.takes?.[v.key] ?? []).filter(
                      (t): t is number => typeof t === 'number' && !isNaN(t) && t > 0
                    );

                    return (
                      <tr key={v.key} className="py-2 hover:bg-slate-100/60 dark:hover:bg-slate-900/40">
                        <td className="py-1.5 text-slate-700 dark:text-slate-300">{v.label}</td>
                        <td className="py-1.5 text-right font-mono text-[11px] text-slate-500 dark:text-slate-400">
                          {rawTakes.length > 0 ? rawTakes.join(' / ') : '—'}
                        </td>
                        <td className="py-1.5 text-right font-mono font-semibold text-slate-900 dark:text-white">
                          {finalVal} {v.unit}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>

          {measurement.notes && (
            <div className="glass-panel p-4 rounded-2xl border border-slate-200 dark:border-slate-800 space-y-1 text-xs">
              <span className="font-semibold text-slate-500 dark:text-slate-400 block">Notas de la Consulta:</span>
              <p className="text-slate-700 dark:text-slate-300 italic">{measurement.notes}</p>
            </div>
          )}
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
    </div>
  );
};
