import React from 'react';
import { AlertTriangle, Eye, Lock } from 'lucide-react';
import { NoteValidationResult } from '../../utils/notes';

export interface NoteFieldProps {
  visibility: 'shared' | 'private';
  label: string;
  badgeLabel?: string;
  value: string;
  onChange: (value: string) => void;
  maxLength: number;
  validation: NoteValidationResult;
  placeholder: string;
  rows?: number;
  textareaClassName?: string;
  compact?: boolean;
}

export const NoteField: React.FC<NoteFieldProps> = ({
  visibility,
  label,
  badgeLabel,
  value,
  onChange,
  maxLength,
  validation,
  placeholder,
  rows = 2,
  textareaClassName = 'bg-slate-50 dark:bg-slate-950 py-2',
  compact = false,
}) => {
  const isShared = visibility === 'shared';
  const resolvedBadge =
    badgeLabel ?? (isShared ? 'Visible para el paciente' : 'Privada · solo profesional');

  return (
    <div>
      <div className="flex items-center justify-between gap-2 mb-1">
        <label className="text-xs font-semibold text-slate-700 dark:text-slate-300 flex items-center gap-1.5 flex-wrap">
          {isShared ? (
            <Eye className="w-3.5 h-3.5 text-brand-500 dark:text-brand-400 shrink-0" />
          ) : (
            <Lock className="w-3.5 h-3.5 text-amber-500 dark:text-amber-400 shrink-0" />
          )}
          <span>{label}</span>
          <span
            className={`${compact ? 'text-[9px]' : 'text-[10px]'} font-semibold px-1.5 py-0.5 rounded-full border ${
              isShared
                ? 'bg-brand-500/15 text-brand-700 dark:text-brand-300 border-brand-500/25'
                : 'bg-amber-500/15 text-amber-700 dark:text-amber-300 border-amber-500/25'
            }`}
          >
            {resolvedBadge}
          </span>
        </label>
        <span
          className={`text-[10px] font-mono shrink-0 ${
            validation.isValid
              ? 'text-slate-400 dark:text-slate-500'
              : 'text-rose-500 dark:text-rose-400 font-bold'
          }`}
        >
          {validation.length}/{maxLength}
        </span>
      </div>
      <textarea
        rows={rows}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder={placeholder}
        className={`w-full px-3 rounded-xl border text-xs text-slate-900 dark:text-white placeholder-slate-400 dark:placeholder-slate-500 focus:outline-none transition-colors ${textareaClassName} ${
          validation.isValid
            ? 'border-slate-200 dark:border-slate-800 focus:border-brand-500'
            : 'border-rose-500 focus:border-rose-500'
        }`}
      />
      {!validation.isValid && (
        <p className="text-[11px] text-rose-500 dark:text-rose-400 mt-1 flex items-center gap-1">
          <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
          <span>{validation.error}</span>
        </p>
      )}
    </div>
  );
};
