import React, { useEffect, useId, useRef } from 'react';
import { createPortal } from 'react-dom';
import {
  Info,
  X,
  TrendingUp,
  AlertCircle,
  Stethoscope,
} from 'lucide-react';
import {
  IndicatorHelpKey,
  getIndicatorHelp,
} from '../../domain/indicatorHelp';

export interface IndicatorHelpButtonProps {
  onClick: () => void;
  ariaLabel: string;
  className?: string;
}

/**
 * Botón discreto y accesible para abrir la ayuda de un indicador.
 * Funciona exclusivamente por clic/tap explícito (sin depender de :hover ni title).
 */
export const IndicatorHelpButton: React.FC<IndicatorHelpButtonProps> = ({
  onClick,
  ariaLabel,
  className = '',
}) => {
  return (
    <button
      type="button"
      onClick={(event) => {
        event.stopPropagation();
        onClick();
      }}
      aria-label={ariaLabel}
      className={`inline-flex items-center justify-center w-6 h-6 rounded-full text-slate-400 dark:text-slate-500 hover:text-brand-500 dark:hover:text-brand-400 hover:bg-brand-500/10 active:bg-brand-500/15 focus:outline-none focus-visible:ring-2 focus-visible:ring-brand-500/60 transition-colors shrink-0 ${className}`}
    >
      <Info className="w-3.5 h-3.5" aria-hidden="true" />
    </button>
  );
};

export interface IndicatorHelpSheetProps {
  helpKey: IndicatorHelpKey | null;
  isMissing?: boolean;
  contextNote?: string;
  onClose: () => void;
}

/**
 * Hoja de ayuda explicativa para el paciente:
 * - Bottom Sheet en móvil
 * - Modal compacto centrado en desktop
 * Montada mediante createPortal en z-50 (por encima de Header y BottomNav en z-30).
 */
export const IndicatorHelpSheet: React.FC<IndicatorHelpSheetProps> = ({
  helpKey,
  isMissing = false,
  contextNote,
  onClose,
}) => {
  const titleId = useId();
  const closeButtonRef = useRef<HTMLButtonElement>(null);
  const previousFocusRef = useRef<HTMLElement | null>(null);
  const onCloseRef = useRef(onClose);
  onCloseRef.current = onClose;

  useEffect(() => {
    if (!helpKey) return;

    previousFocusRef.current =
      document.activeElement instanceof HTMLElement
        ? document.activeElement
        : null;

    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.preventDefault();
        onCloseRef.current();
      }
    };

    document.addEventListener('keydown', handleKeyDown);
    closeButtonRef.current?.focus();

    return () => {
      document.removeEventListener('keydown', handleKeyDown);
      document.body.style.overflow = previousOverflow;
      previousFocusRef.current?.focus();
    };
  }, [helpKey]);

  if (!helpKey || typeof document === 'undefined') {
    return null;
  }

  const content = getIndicatorHelp(helpKey);

  return createPortal(
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-slate-950/60 backdrop-blur-sm sm:p-4"
      onClick={(event) => {
        if (event.target === event.currentTarget) {
          onClose();
        }
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        className="w-full sm:max-w-md max-h-[85vh] flex flex-col glass-panel border-t sm:border border-slate-200 dark:border-slate-700/80 rounded-t-3xl sm:rounded-2xl shadow-2xl overflow-hidden animate-fade-up"
      >
        {/* Indicador visual de Bottom Sheet en móvil */}
        <div className="flex justify-center pt-2.5 pb-1 sm:hidden shrink-0">
          <div className="w-10 h-1 rounded-full bg-slate-300 dark:bg-slate-700" />
        </div>

        {/* Cabecera */}
        <div className="flex items-start justify-between gap-3 px-5 pt-3 sm:pt-5 pb-3 border-b border-slate-200 dark:border-slate-800 shrink-0">
          <div className="min-w-0 space-y-1">
            {content.acronym && (
              <span className="inline-block text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-full bg-brand-500/15 text-brand-600 dark:text-brand-300 border border-brand-500/25">
                {content.acronym}
              </span>
            )}
            <h3
              id={titleId}
              className="text-base font-bold text-slate-900 dark:text-white leading-snug break-words"
            >
              {content.title}
            </h3>
          </div>

          <button
            ref={closeButtonRef}
            type="button"
            onClick={onClose}
            aria-label="Cerrar ayuda"
            className="p-1.5 rounded-xl bg-slate-100 dark:bg-slate-800 text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white hover:bg-slate-200 dark:hover:bg-slate-700 focus:outline-none focus-visible:ring-2 focus-visible:ring-brand-500/60 transition-colors shrink-0"
          >
            <X className="w-4 h-4" aria-hidden="true" />
          </button>
        </div>

        {/* Contenido con scroll vertical interno */}
        <div className="flex-1 overflow-y-auto px-5 py-4 space-y-4 text-xs sm:text-[13px] leading-relaxed">
          {/* Caso borde: dato faltante en esta consulta */}
          {isMissing && (
            <div className="p-3 rounded-xl bg-amber-500/10 border border-amber-500/25 space-y-1">
              <div className="flex items-center gap-1.5 font-bold text-amber-700 dark:text-amber-300 text-xs">
                <AlertCircle className="w-4 h-4 shrink-0" aria-hidden="true" />
                <span>Faltan datos para mostrar este indicador</span>
              </div>
              <p className="text-slate-700 dark:text-slate-300 break-words">
                {content.missingDataRequirements}
              </p>
            </div>
          )}

          {/* Nota contextual (ej. método activo DW/WITHERS) */}
          {contextNote && !isMissing && (
            <div className="p-3 rounded-xl bg-brand-500/10 border border-brand-500/20 text-slate-700 dark:text-slate-200 break-words">
              {contextNote}
            </div>
          )}

          {/* Qué mide */}
          <section className="space-y-1">
            <h4 className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-slate-600 dark:text-slate-300">
              <Info className="w-3.5 h-3.5 text-brand-500 dark:text-brand-400 shrink-0" aria-hidden="true" />
              <span>¿Qué mide?</span>
            </h4>
            <p className="text-slate-700 dark:text-slate-300 break-words">
              {content.whatItMeasures}
            </p>
          </section>

          {/* Cómo interpretar su evolución */}
          <section className="space-y-1">
            <h4 className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-slate-600 dark:text-slate-300">
              <TrendingUp className="w-3.5 h-3.5 text-brand-500 dark:text-brand-400 shrink-0" aria-hidden="true" />
              <span>Cómo leer su evolución</span>
            </h4>
            <p className="text-slate-700 dark:text-slate-300 break-words">
              {content.howToReadEvolution}
            </p>
          </section>

          {/* Aviso de interpretación con el nutricionista */}
          <div className="p-3 rounded-xl bg-slate-100/90 dark:bg-slate-800/70 border border-slate-200 dark:border-slate-700/70 flex items-start gap-2.5">
            <Stethoscope
              className="w-4 h-4 text-brand-500 dark:text-brand-400 shrink-0 mt-0.5"
              aria-hidden="true"
            />
            <p className="text-[11px] sm:text-xs text-slate-600 dark:text-slate-300 break-words">
              {content.professionalNote}
            </p>
          </div>
        </div>

        {/* Pie con acción explícita de cierre */}
        <div className="px-5 pt-3 pb-[max(1rem,env(safe-area-inset-bottom))] sm:pb-4 border-t border-slate-200 dark:border-slate-800 shrink-0">
          <button
            type="button"
            onClick={onClose}
            className="w-full py-2.5 rounded-xl bg-brand-500 hover:bg-brand-400 active:bg-brand-600 text-slate-950 font-bold text-xs sm:text-sm transition-colors shadow-sm shadow-brand-500/20 focus:outline-none focus-visible:ring-2 focus-visible:ring-brand-400"
          >
            Entendido
          </button>
        </div>
      </div>
    </div>,
    document.body
  );
};
