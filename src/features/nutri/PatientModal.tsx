import React, { useState, useEffect } from 'react';
import { createPortal } from 'react-dom';
import { X, UserPlus, Shield, RefreshCw, Mail, AlertTriangle, Eye, Lock } from 'lucide-react';
import { FatMethod, Patient, Sex } from '../../types';
import { generateRandomPin } from '../../utils/crypto';
import {
  isValidEmail,
  normalizePatientEmail,
} from '../../db/repositories/antropo-repository.interface';
import {
  normalizeNote,
  PRIVATE_NOTE_MAX_LENGTH,
  SHARED_NOTE_MAX_LENGTH,
  validateNoteLength,
} from '../../utils/notes';

interface PatientModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSave: (patient: Omit<Patient, 'createdAt' | 'updatedAt'>) => Promise<void>;
  patientToEdit?: Patient;
}

export const PatientModal: React.FC<PatientModalProps> = ({
  isOpen,
  onClose,
  onSave,
  patientToEdit,
}) => {
  const [name, setName] = useState(patientToEdit?.name ?? '');
  const [email, setEmail] = useState(patientToEdit?.email ?? '');
  const [emailError, setEmailError] = useState<string | null>(null);
  const [sex, setSex] = useState<Sex>(patientToEdit?.sex ?? 'M');
  const [birthDate, setBirthDate] = useState(patientToEdit?.birthDate ?? '1995-01-01');
  const [isAthlete, setIsAthlete] = useState(patientToEdit?.isAthlete ?? true);
  const [primaryFatMethod, setPrimaryFatMethod] = useState<FatMethod>(
    patientToEdit?.primaryFatMethod ?? 'WITHERS'
  );
  const [pin, setPin] = useState(() => patientToEdit?.pin ?? generateRandomPin());
  const [sharedNotes, setSharedNotes] = useState(patientToEdit?.sharedNotes ?? '');
  const [notes, setNotes] = useState(patientToEdit?.notes ?? '');
  const [isSubmitting, setIsSubmitting] = useState(false);

  useEffect(() => {
    if (isOpen) {
      setName(patientToEdit?.name ?? '');
      setEmail(patientToEdit?.email ?? '');
      setEmailError(null);
      setSex(patientToEdit?.sex ?? 'M');
      setBirthDate(patientToEdit?.birthDate ?? '1995-01-01');
      setIsAthlete(patientToEdit?.isAthlete ?? true);
      setPrimaryFatMethod(patientToEdit?.primaryFatMethod ?? 'WITHERS');
      setPin(patientToEdit?.pin ?? generateRandomPin());
      setSharedNotes(patientToEdit?.sharedNotes ?? '');
      setNotes(patientToEdit?.notes ?? '');
    }
  }, [isOpen, patientToEdit]);

  if (!isOpen) return null;

  const sharedNotesValidation = validateNoteLength(
    sharedNotes,
    SHARED_NOTE_MAX_LENGTH,
    'Las pautas para el paciente'
  );
  const privateNotesValidation = validateNoteLength(
    notes,
    PRIVATE_NOTE_MAX_LENGTH,
    'Las notas privadas'
  );
  const hasNoteErrors = !sharedNotesValidation.isValid || !privateNotesValidation.isValid;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim() || hasNoteErrors) return;

    const trimmedEmail = email.trim();
    if (trimmedEmail && !isValidEmail(trimmedEmail)) {
      setEmailError('Ingresá un correo electrónico válido (ej. paciente@gmail.com) o dejalo vacío.');
      return;
    }

    setEmailError(null);
    setIsSubmitting(true);
    try {
      const normalizedEmail = normalizePatientEmail(trimmedEmail);
      const normalizedShared = normalizeNote(sharedNotes);
      const normalizedPrivate = normalizeNote(notes);
      await onSave({
        id: patientToEdit?.id ?? `patient-${Date.now()}`,
        name: name.trim(),
        email: normalizedEmail,
        sex,
        birthDate,
        isAthlete,
        primaryFatMethod,
        pin: pin.trim() || generateRandomPin(),
        ...(normalizedShared !== undefined ? { sharedNotes: normalizedShared } : {}),
        ...(normalizedPrivate !== undefined ? { notes: normalizedPrivate } : {}),
      });
      onClose();
    } finally {
      setIsSubmitting(false);
    }
  };

  return createPortal(
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/60 dark:bg-slate-950/80 backdrop-blur-sm animate-fade-up">
      <div className="w-full max-w-md bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-6 shadow-2xl max-h-[90vh] overflow-y-auto">
        <div className="flex items-center justify-between pb-4 border-b border-slate-200 dark:border-slate-800">
          <div className="flex items-center gap-2">
            <UserPlus className="w-5 h-5 text-brand-400" />
            <h2 className="text-lg font-bold text-slate-900 dark:text-white">
              {patientToEdit ? 'Editar Paciente' : 'Nuevo Paciente'}
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1 rounded-lg text-slate-500 dark:text-slate-400 hover:text-slate-950 dark:hover:text-white hover:bg-slate-200 dark:hover:bg-slate-800"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="mt-4 space-y-4">
          <div>
            <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
              Nombre Completo
            </label>
            <input
              type="text"
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Ej. Augusto"
              className="w-full px-3.5 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 text-slate-900 dark:text-white placeholder-slate-400 dark:placeholder-slate-500 focus:outline-none focus:border-brand-500 focus:ring-1 focus:ring-brand-500"
            />
          </div>

          <div>
            <label className="text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1 flex items-center gap-1.5">
              <Mail className="w-3.5 h-3.5 text-brand-400" />
              <span>Email del Paciente (Google)</span>
              <span className="text-[10px] font-normal text-slate-400 dark:text-slate-500">(opcional)</span>
            </label>
            <input
              type="email"
              value={email}
              onChange={(e) => {
                setEmail(e.target.value);
                if (emailError) setEmailError(null);
              }}
              placeholder="paciente@gmail.com"
              className="w-full px-3.5 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 text-slate-900 dark:text-white placeholder-slate-400 dark:placeholder-slate-500 focus:outline-none focus:border-brand-500 focus:ring-1 focus:ring-brand-500 text-xs"
            />
            <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-1 leading-snug">
              Si cargás su correo de Google y estás logueado, podrá entrar como Paciente para ver sus resultados siempre actualizados.
            </p>
            {emailError && (
              <p className="text-[11px] text-rose-500 dark:text-rose-400 mt-1 flex items-center gap-1">
                <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
                <span>{emailError}</span>
              </p>
            )}
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                Sexo Biológico
              </label>
              <select
                value={sex}
                onChange={(e) => setSex(e.target.value as Sex)}
                className="w-full px-3 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 text-slate-900 dark:text-white focus:outline-none focus:border-brand-500"
              >
                <option value="M">Masculino</option>
                <option value="F">Femenino</option>
              </select>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                Fecha de Nacimiento
              </label>
              <input
                type="date"
                required
                value={birthDate}
                onChange={(e) => setBirthDate(e.target.value)}
                className="w-full px-3 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 text-slate-900 dark:text-white focus:outline-none focus:border-brand-500 text-xs"
              />
            </div>
          </div>

          <div className="flex items-center justify-between p-3 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800/80">
            <div>
              <span className="text-xs font-semibold text-slate-900 dark:text-white block">Es Atleta</span>
              <span className="text-[11px] text-slate-500 dark:text-slate-400 block">
                Aplica la ecuación de Withers et al. (1987)
              </span>
            </div>
            <label className="relative inline-flex items-center cursor-pointer">
              <input
                type="checkbox"
                checked={isAthlete}
                onChange={(e) => {
                  setIsAthlete(e.target.checked);
                  if (e.target.checked) setPrimaryFatMethod('WITHERS');
                  else setPrimaryFatMethod('DW');
                }}
                className="sr-only peer"
              />
              <div className="w-11 h-6 bg-slate-200 dark:bg-slate-800 peer-focus:outline-none rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-slate-300 after:border after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:bg-brand-500"></div>
            </label>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                Método % Graso Principal
              </label>
              <select
                value={primaryFatMethod}
                onChange={(e) => setPrimaryFatMethod(e.target.value as FatMethod)}
                className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 text-slate-900 dark:text-white focus:outline-none focus:border-brand-500 text-xs"
              >
                <option value="WITHERS">Withers (Atletas)</option>
                <option value="DW">Durnin & Womersley</option>
              </select>
            </div>

            <div>
              <label className="text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1 flex items-center gap-1">
                <Shield className="w-3 h-3 text-brand-400" />
                PIN de Cifrado (Link)
              </label>
              <div className="flex items-center gap-1.5">
                <input
                  type="text"
                  inputMode="numeric"
                  maxLength={6}
                  value={pin}
                  onChange={(e) => setPin(e.target.value)}
                  placeholder="4 dígitos"
                  className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 text-slate-900 dark:text-white font-mono text-center focus:outline-none focus:border-brand-500 text-xs"
                />
                <button
                  type="button"
                  onClick={() => setPin(generateRandomPin())}
                  title="Generar nuevo PIN aleatorio"
                  className="p-2 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 text-slate-500 dark:text-slate-400 hover:text-brand-500 dark:hover:text-brand-400 hover:border-slate-300 dark:hover:border-slate-700 transition-colors shrink-0"
                >
                  <RefreshCw className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          </div>

          <div className="space-y-3 pt-1">
            <div>
              <div className="flex items-center justify-between gap-2 mb-1">
                <label className="text-xs font-semibold text-slate-700 dark:text-slate-300 flex items-center gap-1.5">
                  <Eye className="w-3.5 h-3.5 text-brand-500 dark:text-brand-400" />
                  <span>Pautas / Notas Generales</span>
                  <span className="text-[10px] font-semibold px-1.5 py-0.5 rounded-full bg-brand-500/15 text-brand-700 dark:text-brand-300 border border-brand-500/25">
                    Visible para el paciente
                  </span>
                </label>
                <span
                  className={`text-[10px] font-mono ${
                    sharedNotesValidation.isValid
                      ? 'text-slate-400 dark:text-slate-500'
                      : 'text-rose-500 dark:text-rose-400 font-bold'
                  }`}
                >
                  {sharedNotesValidation.length}/{SHARED_NOTE_MAX_LENGTH}
                </span>
              </div>
              <textarea
                rows={2}
                value={sharedNotes}
                onChange={(e) => setSharedNotes(e.target.value)}
                placeholder="Objetivos de la etapa, recomendaciones generales, avisos..."
                className={`w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-950 border text-slate-900 dark:text-white placeholder-slate-400 dark:placeholder-slate-500 text-xs focus:outline-none ${
                  sharedNotesValidation.isValid
                    ? 'border-slate-200 dark:border-slate-800 focus:border-brand-500'
                    : 'border-rose-500 focus:border-rose-500'
                }`}
              />
              {!sharedNotesValidation.isValid && (
                <p className="text-[11px] text-rose-500 dark:text-rose-400 mt-1 flex items-center gap-1">
                  <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
                  <span>{sharedNotesValidation.error}</span>
                </p>
              )}
            </div>

            <div>
              <div className="flex items-center justify-between gap-2 mb-1">
                <label className="text-xs font-semibold text-slate-700 dark:text-slate-300 flex items-center gap-1.5">
                  <Lock className="w-3.5 h-3.5 text-amber-500 dark:text-amber-400" />
                  <span>Notas Privadas del Consultorio</span>
                  <span className="text-[10px] font-semibold px-1.5 py-0.5 rounded-full bg-amber-500/15 text-amber-700 dark:text-amber-300 border border-amber-500/25">
                    Privada · solo profesional
                  </span>
                </label>
                <span
                  className={`text-[10px] font-mono ${
                    privateNotesValidation.isValid
                      ? 'text-slate-400 dark:text-slate-500'
                      : 'text-rose-500 dark:text-rose-400 font-bold'
                  }`}
                >
                  {privateNotesValidation.length}/{PRIVATE_NOTE_MAX_LENGTH}
                </span>
              </div>
              <textarea
                rows={2}
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder="Observaciones internas, lesiones, recordatorios clínicos (no visibles para el paciente)..."
                className={`w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-950 border text-slate-900 dark:text-white placeholder-slate-400 dark:placeholder-slate-500 text-xs focus:outline-none ${
                  privateNotesValidation.isValid
                    ? 'border-slate-200 dark:border-slate-800 focus:border-brand-500'
                    : 'border-rose-500 focus:border-rose-500'
                }`}
              />
              {!privateNotesValidation.isValid && (
                <p className="text-[11px] text-rose-500 dark:text-rose-400 mt-1 flex items-center gap-1">
                  <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
                  <span>{privateNotesValidation.error}</span>
                </p>
              )}
            </div>
          </div>

          <div className="pt-2 flex justify-end gap-2">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 rounded-xl text-xs font-semibold text-slate-500 dark:text-slate-400 hover:text-slate-950 dark:hover:text-white"
            >
              Cancelar
            </button>
            <button
              type="submit"
              disabled={isSubmitting || hasNoteErrors}
              className="px-5 py-2.5 rounded-xl text-xs font-bold bg-brand-500 text-slate-950 hover:bg-brand-400 disabled:opacity-40 shadow-lg shadow-brand-500/25 transition-all"
            >
              {patientToEdit ? 'Guardar Cambios' : 'Crear Paciente'}
            </button>
          </div>
        </form>
      </div>
    </div>,
    document.body
  );
};
