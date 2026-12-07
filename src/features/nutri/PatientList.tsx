import React, { useState } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import {
  UserPlus,
  Search,
  ChevronRight,
  ChevronDown,
  ChevronUp,
  PlusCircle,
  Calendar,
  Flame,
  Weight,
  Compass,
  History,
  FileSpreadsheet,
  Pencil,
  Trash2,
  Mail,
  Eye,
  Lock,
} from 'lucide-react';
import { db, deletePatientFromDb, savePatientToDb } from '../../db';
import { Patient } from '../../types';
import { PatientModal } from './PatientModal';
import { CsvImportModal } from './CsvImportModal';
import {
  computeResults,
  formatMeasurementDateLabel,
  sortMeasurementsChronological,
} from '../../utils/calculator';
import { normalizeNote } from '../../utils/notes';

interface PatientListProps {
  onSelectPatient: (patientId: string) => void;
  onSelectMeasurement?: (patientId: string, measurementId: string) => void;
  onNewMeasurement: (patientId: string) => void;
}

export const PatientList: React.FC<PatientListProps> = ({
  onSelectPatient,
  onSelectMeasurement,
  onNewMeasurement,
}) => {
  const [search, setSearch] = useState('');
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [patientToEdit, setPatientToEdit] = useState<Patient | undefined>(undefined);
  const [isCsvModalOpen, setIsCsvModalOpen] = useState(false);
  const [expandedPatientId, setExpandedPatientId] = useState<string | null>(null);

  const patients = useLiveQuery(() => db.patients.toArray(), []);
  const measurements = useLiveQuery(() => db.measurements.toArray(), []);

  const handleOpenCreateModal = () => {
    setPatientToEdit(undefined);
    setIsModalOpen(true);
  };

  const handleOpenEditModal = (patient: Patient) => {
    setPatientToEdit(patient);
    setIsModalOpen(true);
  };

  const handleSavePatient = async (
    patientData: Omit<Patient, 'createdAt' | 'updatedAt'>
  ) => {
    const now = Date.now();
    await savePatientToDb({
      ...patientData,
      createdAt: patientToEdit?.createdAt ?? now,
      updatedAt: now,
    });
  };

  const handleDeletePatient = async (patient: Patient, measurementCount: number) => {
    const measLabel =
      measurementCount === 0
        ? 'sin mediciones registradas'
        : `junto con ${measurementCount} medición${measurementCount === 1 ? '' : 'es'}`;
    const emailWarning = patient.email
      ? `\n\nTambién se revocará inmediatamente el acceso en la nube para ${patient.email}.`
      : '';

    if (
      confirm(
        `¿Eliminar a "${patient.name}" (${measLabel})? Esta acción no se puede deshacer.${emailWarning}`
      )
    ) {
      await deletePatientFromDb(patient.id);
      if (expandedPatientId === patient.id) {
        setExpandedPatientId(null);
      }
    }
  };

  const normalizedSearch = search.trim().toLowerCase();
  const filteredPatients = (patients ?? []).filter(
    (p) =>
      p.name.toLowerCase().includes(normalizedSearch) ||
      (p.email?.toLowerCase().includes(normalizedSearch) ?? false)
  );

  const totalPatientsCount = (patients ?? []).length;
  const totalMeasurementsCount = (measurements ?? []).length;

  return (
    <div className="px-4 pt-4 pb-32 sm:px-6 sm:pt-6 lg:pb-12 space-y-4 w-full">
      {/* Encabezado y barra superior con buscador y botones */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div className="hidden lg:block shrink-0">
          <h2 className="text-lg font-bold text-slate-900 dark:text-white leading-tight">
            Mis Pacientes
          </h2>
          <span className="text-xs text-slate-500 dark:text-slate-400">
            {totalPatientsCount} {totalPatientsCount === 1 ? 'paciente' : 'pacientes'} ·{' '}
            {totalMeasurementsCount} {totalMeasurementsCount === 1 ? 'medición' : 'mediciones'}
          </span>
        </div>

        <div className="flex items-center gap-2 flex-1 lg:max-w-xl">
          <div className="relative flex-1">
            <Search className="w-4 h-4 text-slate-400 dark:text-slate-500 absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Buscar por nombre o email..."
              className="w-full pl-9 pr-3.5 py-2.5 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-sm text-slate-900 dark:text-white placeholder-slate-400 dark:placeholder-slate-500 focus:outline-none focus:border-brand-500"
            />
          </div>
          <button
            onClick={() => setIsCsvModalOpen(true)}
            title="Importar controles y pacientes vía CSV"
            className="flex items-center gap-1.5 px-3 py-2.5 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 hover:border-slate-300 dark:hover:border-slate-700 text-slate-700 dark:text-slate-300 hover:text-slate-950 dark:hover:text-white font-semibold text-xs shrink-0 transition-all"
          >
            <FileSpreadsheet className="w-4 h-4 text-emerald-400" />
            <span className="hidden sm:inline">CSV</span>
          </button>
          <button
            onClick={handleOpenCreateModal}
            className="flex items-center gap-1.5 px-3.5 py-2.5 rounded-xl bg-brand-500 text-slate-950 font-bold text-xs hover:bg-brand-400 shadow-lg shadow-brand-500/20 shrink-0 transition-all"
          >
            <UserPlus className="w-4 h-4" />
            <span>Nuevo</span>
          </button>
        </div>
      </div>

      {/* Lista / Grilla multi-columna de pacientes */}
      <div>
        {(patients ?? []).length === 0 ? (
          <div className="p-8 text-center glass-panel rounded-2xl border border-slate-200 dark:border-slate-800 space-y-3 max-w-lg mx-auto">
            <span className="text-[10px] font-bold uppercase tracking-wider text-brand-400 block">
              Paso 2 de 2 · Comenzar a Evaluar
            </span>
            <h3 className="text-base font-bold text-slate-900 dark:text-white">
              Cargá tu primer paciente
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400 max-w-xs mx-auto leading-relaxed">
              Creá la ficha con sus datos básicos (y su email de Google si querés habilitarle su portal) para iniciar su primera medición ISAK, o importá un historial vía CSV.
            </p>
            <div className="pt-2 flex items-center justify-center gap-2">
              <button
                onClick={handleOpenCreateModal}
                className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-brand-500 text-slate-950 font-bold text-xs hover:bg-brand-400 shadow-lg shadow-brand-500/20 transition-all"
              >
                <UserPlus className="w-4 h-4" />
                <span>Crear Paciente</span>
              </button>
              <button
                onClick={() => setIsCsvModalOpen(true)}
                className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 hover:border-slate-300 dark:hover:border-slate-700 text-slate-800 dark:text-slate-200 text-xs font-semibold transition-all"
              >
                <FileSpreadsheet className="w-4 h-4 text-emerald-400" />
                <span>Importar CSV</span>
              </button>
            </div>
          </div>
        ) : filteredPatients.length === 0 ? (
          <div className="p-8 text-center glass-panel rounded-2xl border border-slate-200 dark:border-slate-800">
            <p className="text-sm text-slate-500 dark:text-slate-400">
              No se encontraron pacientes para "{search}".
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4 items-start">
          {filteredPatients.map((patient) => {
            const patientMeas = [
              ...sortMeasurementsChronological(
                (measurements ?? []).filter((m) => m.patientId === patient.id)
              ),
            ].reverse();

            const latestMeas = patientMeas[0];
            const results = latestMeas
              ? computeResults(latestMeas.finals, patient, latestMeas.date)
              : null;
            const isExpanded = expandedPatientId === patient.id;

            return (
              <div
                key={patient.id}
                className="glass-panel p-4 rounded-2xl border border-slate-200 dark:border-slate-800/80 hover:border-slate-300 dark:hover:border-slate-700 transition-all flex flex-col gap-3 group"
              >
                <div className="flex items-start justify-between gap-2">
                  <div
                    onClick={() => onSelectPatient(patient.id)}
                    className="flex-1 min-w-0 cursor-pointer"
                  >
                    <div className="flex items-center gap-2 flex-wrap">
                      <h3 className="font-bold text-slate-900 dark:text-white group-hover:text-brand-600 dark:group-hover:text-brand-300 transition-colors truncate">
                        {patient.name}
                      </h3>
                      <span className="text-[10px] font-semibold px-2 py-0.5 rounded-full bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300">
                        {patient.sex === 'M' ? 'Masc' : 'Fem'}
                      </span>
                      {patient.isAthlete && (
                        <span className="text-[10px] font-semibold px-2 py-0.5 rounded-full bg-emerald-500/10 text-emerald-400 border border-emerald-500/20">
                          Atleta
                        </span>
                      )}
                    </div>
                    <div className="flex flex-wrap items-center gap-x-3 gap-y-0.5 text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                      <span className="flex items-center gap-1.5">
                        <Calendar className="w-3 h-3 text-slate-400 dark:text-slate-500" />
                        {latestMeas ? (
                          <span>
                            Última toma: {formatMeasurementDateLabel(latestMeas, patientMeas)}
                          </span>
                        ) : (
                          <span>Sin mediciones previas</span>
                        )}
                      </span>
                      {patient.email && (
                        <span
                          className="inline-flex items-center gap-1 text-[11px] text-brand-400/90 truncate max-w-[220px]"
                          title={`Portal habilitado para ${patient.email}`}
                        >
                          <Mail className="w-3 h-3 shrink-0" />
                          <span className="truncate">{patient.email}</span>
                        </span>
                      )}
                      {normalizeNote(patient.sharedNotes) && (
                        <span
                          className="inline-flex items-center gap-1 text-[10px] font-semibold px-1.5 py-0.5 rounded-full bg-brand-500/10 text-brand-600 dark:text-brand-300 border border-brand-500/20"
                          title="Tiene pautas visibles para el paciente"
                        >
                          <Eye className="w-2.5 h-2.5 shrink-0" />
                          <span>Pautas</span>
                        </span>
                      )}
                      {normalizeNote(patient.notes) && (
                        <span
                          className="inline-flex items-center gap-1 text-[10px] font-semibold px-1.5 py-0.5 rounded-full bg-amber-500/10 text-amber-700 dark:text-amber-300 border border-amber-500/20"
                          title="Tiene notas privadas del profesional"
                        >
                          <Lock className="w-2.5 h-2.5 shrink-0" />
                          <span>Privada</span>
                        </span>
                      )}
                    </div>
                  </div>

                  <div className="flex items-center gap-1 shrink-0">
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        handleOpenEditModal(patient);
                      }}
                      title="Editar datos, email y notas del paciente"
                      aria-label={`Editar paciente ${patient.name}`}
                      className="p-1.5 rounded-lg text-slate-500 dark:text-slate-400 hover:text-amber-500 dark:hover:text-amber-400 hover:bg-amber-400/10 transition-colors"
                    >
                      <Pencil className="w-4 h-4" />
                    </button>
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        void handleDeletePatient(patient, patientMeas.length);
                      }}
                      title="Eliminar paciente y todas sus mediciones"
                      aria-label={`Eliminar paciente ${patient.name}`}
                      className="p-1.5 rounded-lg text-slate-500 dark:text-slate-400 hover:text-rose-500 dark:hover:text-rose-400 hover:bg-rose-500/10 transition-colors"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() => onSelectPatient(patient.id)}
                      aria-label={`Abrir paciente ${patient.name}`}
                      className="p-1 text-slate-400 dark:text-slate-500 group-hover:text-brand-400 transition-colors"
                    >
                      <ChevronRight className="w-5 h-5" />
                    </button>
                  </div>
                </div>

                {/* Métricas destacadas de la última medición */}
                {results && (
                  <div
                    onClick={() => onSelectPatient(patient.id)}
                    className="grid grid-cols-3 gap-2 pt-2 border-t border-slate-200 dark:border-slate-800/60 text-xs cursor-pointer"
                  >
                    <div className="flex items-center gap-1.5 bg-white/90 dark:bg-slate-900/60 px-2.5 py-1.5 rounded-xl border border-slate-200 dark:border-slate-800/50">
                      <Weight className="w-3.5 h-3.5 text-slate-500 dark:text-slate-400" />
                      <div>
                        <span className="text-[10px] text-slate-400 dark:text-slate-500 block">Peso</span>
                        <span className="font-bold text-slate-900 dark:text-white">
                          {results.weight ?? '—'} kg
                        </span>
                      </div>
                    </div>

                    <div className="flex items-center gap-1.5 bg-white/90 dark:bg-slate-900/60 px-2.5 py-1.5 rounded-xl border border-slate-200 dark:border-slate-800/50">
                      <Flame className="w-3.5 h-3.5 text-rose-400" />
                      <div>
                        <span className="text-[10px] text-slate-400 dark:text-slate-500 block">
                          % Grasa ({results.primaryFat?.method ?? '—'})
                        </span>
                        <span className="font-bold text-rose-400">
                          {results.primaryFat?.fatPct ?? '—'}%
                        </span>
                      </div>
                    </div>

                    <div className="flex items-center gap-1.5 bg-white/90 dark:bg-slate-900/60 px-2.5 py-1.5 rounded-xl border border-slate-200 dark:border-slate-800/50">
                      <Compass className="w-3.5 h-3.5 text-sky-400" />
                      <div>
                        <span className="text-[10px] text-slate-400 dark:text-slate-500 block">Somatotipo</span>
                        <span className="font-bold text-sky-400 text-[11px] truncate block max-w-[80px]">
                          {results.somatotype?.category ?? 'N/D'}
                        </span>
                      </div>
                    </div>
                  </div>
                )}

                {/* Botón de historial desplegable y acción de nueva medición */}
                <div className="flex items-center justify-between pt-1">
                  {patientMeas.length > 0 ? (
                    <button
                      type="button"
                      onClick={() =>
                        setExpandedPatientId(isExpanded ? null : patient.id)
                      }
                      className="flex items-center gap-1.5 text-[11px] font-semibold text-slate-700 dark:text-slate-300 hover:text-brand-600 dark:hover:text-brand-300 py-1 px-2.5 rounded-lg bg-white/90 dark:bg-slate-900/80 border border-slate-200 dark:border-slate-800 hover:border-brand-500/30 transition-all"
                    >
                      <History className="w-3.5 h-3.5 text-brand-400" />
                      <span>
                        {patientMeas.length} medición
                        {patientMeas.length === 1 ? '' : 'es'}
                      </span>
                      {isExpanded ? (
                        <ChevronUp className="w-3.5 h-3.5 text-slate-500 dark:text-slate-400" />
                      ) : (
                        <ChevronDown className="w-3.5 h-3.5 text-slate-500 dark:text-slate-400" />
                      )}
                    </button>
                  ) : (
                    <span className="text-[11px] text-slate-400 dark:text-slate-500">
                      0 mediciones
                    </span>
                  )}

                  <button
                    type="button"
                    onClick={() => onNewMeasurement(patient.id)}
                    className="flex items-center gap-1 text-xs font-semibold text-brand-600 dark:text-brand-400 hover:text-brand-700 dark:hover:text-brand-300 py-1 px-2.5 rounded-lg hover:bg-brand-500/10 transition-colors"
                  >
                    <PlusCircle className="w-3.5 h-3.5" />
                    <span>Medir</span>
                  </button>
                </div>

                {/* Historial desplegable de mediciones individuales */}
                {isExpanded && patientMeas.length > 0 && (
                  <div className="pt-2 border-t border-slate-200 dark:border-slate-800/80 space-y-1.5 animate-fade-up">
                    <span className="text-[10px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400 block px-1">
                      Historial de mediciones ({patientMeas.length})
                    </span>
                    <div className="space-y-1.5">
                      {patientMeas.map((meas, idx) => {
                        const measRes = computeResults(
                          meas.finals,
                          patient,
                          meas.date
                        );
                        const chronologicalNum = patientMeas.length - idx;

                        return (
                          <button
                            key={meas.id}
                            type="button"
                            onClick={() =>
                              onSelectMeasurement
                                ? onSelectMeasurement(patient.id, meas.id)
                                : onSelectPatient(patient.id)
                            }
                            className="w-full flex items-center justify-between px-3 py-2 rounded-xl bg-slate-50/90 dark:bg-slate-950/90 hover:bg-slate-100 dark:hover:bg-slate-900 border border-slate-200 dark:border-slate-800/80 hover:border-brand-500/40 text-xs transition-all group/item"
                          >
                            <div className="flex items-center gap-2">
                              <span className="text-[10px] font-mono font-bold px-1.5 py-0.5 rounded bg-slate-100 dark:bg-slate-800 text-brand-600 dark:text-brand-300">
                                #{chronologicalNum}
                              </span>
                              <span className="font-mono font-semibold text-slate-900 dark:text-white">
                                {formatMeasurementDateLabel(meas, patientMeas)}
                              </span>
                              {idx === 0 && (
                                <span className="text-[10px] font-semibold px-1.5 py-0.5 rounded-full bg-brand-500/15 text-brand-600 dark:text-brand-300 border border-brand-500/30">
                                  Última
                                </span>
                              )}
                            </div>

                            <div className="flex items-center gap-2.5 text-[11px] font-mono">
                              <span className="text-slate-700 dark:text-slate-300">
                                {measRes.weight !== undefined
                                  ? `${measRes.weight} kg`
                                  : '—'}
                              </span>
                              <span className="text-rose-400 font-semibold">
                                {measRes.primaryFat?.fatPct !== undefined
                                  ? `${measRes.primaryFat.fatPct}%`
                                  : '—'}
                              </span>
                              <ChevronRight className="w-3.5 h-3.5 text-slate-400 dark:text-slate-500 group-hover/item:text-brand-400 transition-colors" />
                            </div>
                          </button>
                        );
                      })}
                    </div>
                  </div>
                )}
              </div>
            );
          })}
          </div>
        )}
      </div>

      <PatientModal
        isOpen={isModalOpen}
        onClose={() => {
          setIsModalOpen(false);
          setPatientToEdit(undefined);
        }}
        onSave={handleSavePatient}
        patientToEdit={patientToEdit}
      />

      <CsvImportModal
        isOpen={isCsvModalOpen}
        onClose={() => setIsCsvModalOpen(false)}
        existingPatients={patients ?? []}
        existingMeasurements={measurements ?? []}
      />
    </div>
  );
};
