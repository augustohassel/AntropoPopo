import React from 'react';
import { Weight, Flame, Sparkles, Clock } from 'lucide-react';
import { MeasurementResults } from '../../types';
import {
  calculateDaysBetween,
  calculateDelta,
  formatSignedDelta,
} from '../../utils/calculator';
import {
  IndicatorHelpKey,
  getFatMethodDescription,
} from '../../domain/indicatorHelp';
import { IndicatorHelpButton } from './IndicatorHelpSheet';

export interface IndicatorHelpTrigger {
  key: IndicatorHelpKey;
  isMissing?: boolean;
  contextNote?: string;
}

export interface MeasurementSummaryCardsProps {
  results: MeasurementResults;
  previousResults?: MeasurementResults;
  previousDate?: string;
  currentDate: string;
  controlIndex?: number;
  totalControls?: number;
  showHelp?: boolean;
  onOpenHelp?: (trigger: IndicatorHelpTrigger) => void;
}

const DeltaPill: React.FC<{ text?: string; compact?: boolean }> = ({
  text,
  compact = false,
}) => {
  if (!text) return null;
  return (
    <span
      className={`inline-flex items-center font-mono font-semibold rounded-full bg-slate-100 dark:bg-slate-800/90 text-slate-600 dark:text-slate-300 border border-slate-200/90 dark:border-slate-700/80 whitespace-nowrap ${
        compact ? 'text-[10px] px-1.5 py-0.5' : 'text-[11px] px-2 py-0.5'
      }`}
    >
      Δ {text}
    </span>
  );
};

export const MeasurementSummaryCards: React.FC<MeasurementSummaryCardsProps> = ({
  results,
  previousResults,
  previousDate,
  currentDate,
  controlIndex,
  totalControls,
  showHelp = false,
  onOpenHelp,
}) => {
  const daysSincePrevious = previousDate
    ? calculateDaysBetween(previousDate, currentDate)
    : undefined;

  const weightDelta = formatSignedDelta(
    calculateDelta(results.weight, previousResults?.weight, 1),
    'kg',
    1
  );
  const bmiDelta = formatSignedDelta(
    calculateDelta(results.bmi, previousResults?.bmi, 1),
    '',
    1
  );
  const fatPctDelta = formatSignedDelta(
    calculateDelta(
      results.primaryFat?.fatPct,
      previousResults?.primaryFat?.fatPct,
      1
    ),
    '%',
    1
  );
  const fatKgDelta = formatSignedDelta(
    calculateDelta(
      results.primaryFat?.fatKg,
      previousResults?.primaryFat?.fatKg,
      1
    ),
    'kg',
    1
  );
  const leanKgDelta = formatSignedDelta(
    calculateDelta(
      results.primaryFat?.leanKg,
      previousResults?.primaryFat?.leanKg,
      1
    ),
    'kg',
    1
  );
  const sum6Delta = formatSignedDelta(
    calculateDelta(results.sum6, previousResults?.sum6, 1),
    'mm',
    1
  );
  const sum8Delta = formatSignedDelta(
    calculateDelta(results.sum8, previousResults?.sum8, 1),
    'mm',
    1
  );
  const whrDelta = formatSignedDelta(
    calculateDelta(results.waistHipRatio, previousResults?.waistHipRatio, 2),
    '',
    2
  );
  const whtrDelta = formatSignedDelta(
    calculateDelta(results.waistHeightRatio, previousResults?.waistHeightRatio, 2),
    '',
    2
  );
  const ambDelta = formatSignedDelta(
    calculateDelta(results.armMuscleArea, previousResults?.armMuscleArea, 1),
    'cm²',
    1
  );
  const corrArmDelta = formatSignedDelta(
    calculateDelta(results.correctedArm, previousResults?.correctedArm, 1),
    'cm',
    1
  );
  const corrCalfDelta = formatSignedDelta(
    calculateDelta(results.correctedCalf, previousResults?.correctedCalf, 1),
    'cm',
    1
  );

  const highlightChips = [
    weightDelta ? { label: 'Peso', value: weightDelta } : null,
    fatKgDelta ? { label: 'Grasa', value: fatKgDelta } : null,
    leanKgDelta ? { label: 'Magra', value: leanKgDelta } : null,
    sum6Delta ? { label: 'Suma 6', value: sum6Delta } : null,
  ].filter((chip): chip is { label: string; value: string } => chip !== null);

  const formatDaysLabel = (days?: number): string | null => {
    if (days === undefined) return null;
    if (days === 0) return 'mismo día';
    if (days === 1) return '1 día después';
    return `${days} días después`;
  };

  const daysLabel = formatDaysLabel(daysSincePrevious);

  const triggerHelp = (trigger: IndicatorHelpTrigger) => {
    if (showHelp && onOpenHelp) {
      onOpenHelp(trigger);
    }
  };

  return (
    <div className="space-y-4">
      {/* Franja de contexto y síntesis neutra de cambios */}
      <div className="glass-panel p-3.5 rounded-2xl border border-slate-200 dark:border-slate-800 space-y-2">
        <div className="flex flex-wrap items-center justify-between gap-2 text-[11px]">
          <div className="flex items-center gap-1.5 font-semibold text-slate-700 dark:text-slate-200">
            <Sparkles className="w-3.5 h-3.5 text-brand-400 shrink-0" aria-hidden="true" />
            {controlIndex !== undefined && totalControls !== undefined && controlIndex >= 0 ? (
              <span>
                Control #{controlIndex + 1} de {totalControls}
              </span>
            ) : (
              <span>Resumen de la consulta</span>
            )}
          </div>

          {previousDate ? (
            <span className="inline-flex items-center gap-1 text-slate-500 dark:text-slate-400">
              <Clock className="w-3 h-3 shrink-0" aria-hidden="true" />
              <span>
                vs. {previousDate}
                {daysLabel ? ` · ${daysLabel}` : ''}
              </span>
            </span>
          ) : (
            <span className="text-slate-500 dark:text-slate-400">
              Línea base inicial
            </span>
          )}
        </div>

        {previousResults ? (
          highlightChips.length > 0 ? (
            <div className="flex flex-wrap gap-1.5">
              {highlightChips.map((chip) => (
                <span
                  key={chip.label}
                  className="inline-flex items-center gap-1 text-[11px] px-2 py-0.5 rounded-lg bg-slate-100 dark:bg-slate-800/90 border border-slate-200 dark:border-slate-700/70 text-slate-700 dark:text-slate-200"
                >
                  <span className="text-slate-500 dark:text-slate-400">{chip.label}:</span>
                  <span className="font-mono font-semibold">{chip.value}</span>
                </span>
              ))}
            </div>
          ) : (
            <p className="text-[11px] text-slate-500 dark:text-slate-400">
              Sin métricas comparables con la consulta anterior por datos incompletos.
            </p>
          )
        ) : (
          <p className="text-[11px] text-slate-500 dark:text-slate-400">
            Primera evaluación registrada: sirve como referencia inicial para seguir cambios en próximos controles.
          </p>
        )}
      </div>

      {/* Tarjetas Principales: Peso & % Grasa */}
      <div className="grid grid-cols-2 gap-3">
        <div className="glass-panel p-4 rounded-2xl border border-slate-200 dark:border-slate-800 space-y-1.5 min-w-0">
          <div className="flex items-center justify-between gap-1">
            <span className="text-xs font-semibold text-slate-500 dark:text-slate-400 flex items-center gap-1.5 min-w-0">
              <Weight className="w-4 h-4 text-brand-400 shrink-0" aria-hidden="true" />
              <span className="truncate">Peso Corporal</span>
            </span>
            {showHelp && (
              <IndicatorHelpButton
                ariaLabel="Ayuda sobre Índice de Masa Corporal (IMC)"
                onClick={() =>
                  triggerHelp({
                    key: 'bmi',
                    isMissing: results.bmi === undefined,
                  })
                }
              />
            )}
          </div>
          <div className="flex flex-wrap items-baseline justify-between gap-1">
            <div className="flex items-baseline gap-1">
              <span className="text-2xl sm:text-3xl font-extrabold font-mono text-slate-900 dark:text-white">
                {results.weight ?? '—'}
              </span>
              <span className="text-xs text-slate-500 dark:text-slate-400 font-bold">kg</span>
            </div>
            <DeltaPill text={weightDelta} compact />
          </div>
          <span className="text-[11px] text-slate-400 dark:text-slate-500 block">
            Talla: {results.height !== undefined ? `${results.height} cm` : '—'} · IMC:{' '}
            {results.bmi ?? '—'}
            {bmiDelta ? ` (${bmiDelta})` : ''}
          </span>
        </div>

        <div className="glass-panel p-4 rounded-2xl border border-slate-200 dark:border-slate-800 space-y-1.5 min-w-0">
          <div className="flex items-center justify-between gap-1">
            <span className="text-xs font-semibold text-slate-500 dark:text-slate-400 flex items-center gap-1.5 min-w-0">
              <Flame className="w-4 h-4 text-rose-400 shrink-0" aria-hidden="true" />
              <span className="truncate">% Grasa Corporal</span>
            </span>
            {showHelp && (
              <IndicatorHelpButton
                ariaLabel="Ayuda sobre porcentaje de grasa corporal y método"
                onClick={() => {
                  const methodDesc = getFatMethodDescription(results.primaryFat?.method);
                  triggerHelp({
                    key: 'bodyFat',
                    isMissing: !results.primaryFat,
                    contextNote:
                      results.primaryFat && methodDesc
                        ? `En esta consulta se aplicó el método ${results.primaryFat.method}: ${methodDesc}.`
                        : undefined,
                  });
                }}
              />
            )}
          </div>
          <div className="flex flex-wrap items-baseline justify-between gap-1">
            <div className="flex items-baseline gap-1">
              <span className="text-2xl sm:text-3xl font-extrabold font-mono text-rose-400">
                {results.primaryFat?.fatPct ?? '—'}
              </span>
              <span className="text-xs text-rose-400/80 font-bold">%</span>
            </div>
            <DeltaPill text={fatPctDelta} compact />
          </div>
          <span className="text-[11px] text-slate-400 dark:text-slate-500 block">
            Método: {results.primaryFat?.method ?? '—'}
          </span>
        </div>
      </div>

      {/* Fraccionamiento Bicompartimental */}
      <div className="glass-panel p-4 rounded-2xl border border-slate-200 dark:border-slate-800 space-y-3">
        <div className="flex items-center justify-between gap-2">
          <h3 className="text-xs font-bold uppercase tracking-wider text-slate-700 dark:text-slate-300">
            Fraccionamiento Bicompartimental
          </h3>
          {showHelp && (
            <IndicatorHelpButton
              ariaLabel="Ayuda sobre fraccionamiento bicompartimental"
              onClick={() =>
                triggerHelp({
                  key: 'bicompartmental',
                  isMissing: !results.primaryFat,
                })
              }
            />
          )}
        </div>

        {results.primaryFat ? (
          <>
            <div className="grid grid-cols-2 gap-3">
              <div className="p-3 rounded-xl bg-rose-500/10 border border-rose-500/20 text-center space-y-1">
                <span className="text-[11px] font-semibold text-rose-600 dark:text-rose-300 block">
                  Masa Grasa
                </span>
                <span className="text-xl font-bold font-mono text-rose-400 block">
                  {results.primaryFat.fatKg} kg
                </span>
                {fatKgDelta && (
                  <div className="flex justify-center">
                    <DeltaPill text={fatKgDelta} compact />
                  </div>
                )}
                <div className="flex items-center justify-center gap-0.5 text-[10px] text-slate-500 dark:text-slate-400 pt-0.5">
                  <span>FMI: {results.primaryFat.fmi} kg/m²</span>
                  {showHelp && (
                    <IndicatorHelpButton
                      ariaLabel="Ayuda sobre Índice de Masa Grasa (FMI)"
                      onClick={() =>
                        triggerHelp({
                          key: 'fmi',
                          isMissing: results.primaryFat?.fmi === undefined,
                        })
                      }
                    />
                  )}
                </div>
              </div>

              <div className="p-3 rounded-xl bg-brand-500/10 border border-brand-500/20 text-center space-y-1">
                <span className="text-[11px] font-semibold text-brand-600 dark:text-brand-300 block">
                  Masa Magra
                </span>
                <span className="text-xl font-bold font-mono text-brand-400 block">
                  {results.primaryFat.leanKg} kg
                </span>
                {leanKgDelta && (
                  <div className="flex justify-center">
                    <DeltaPill text={leanKgDelta} compact />
                  </div>
                )}
                <div className="flex items-center justify-center gap-0.5 text-[10px] text-slate-500 dark:text-slate-400 pt-0.5">
                  <span>FFMI: {results.primaryFat.ffmi} kg/m²</span>
                  {showHelp && (
                    <IndicatorHelpButton
                      ariaLabel="Ayuda sobre Índice de Masa Libre de Grasa (FFMI)"
                      onClick={() =>
                        triggerHelp({
                          key: 'ffmi',
                          isMissing: results.primaryFat?.ffmi === undefined,
                        })
                      }
                    />
                  )}
                </div>
              </div>
            </div>

            <div>
              <div className="w-full bg-white dark:bg-slate-900 h-3 rounded-full overflow-hidden flex border border-slate-200 dark:border-slate-800">
                <div
                  className="bg-rose-500 h-full transition-all"
                  style={{ width: `${results.primaryFat.fatPct}%` }}
                />
                <div className="bg-brand-500 h-full flex-1 transition-all" />
              </div>
              <div className="flex justify-between text-[10px] text-slate-400 dark:text-slate-500 mt-1">
                <span>Grasa ({results.primaryFat.fatPct}%)</span>
                <span>
                  Masa Libre de Grasa ({(100 - results.primaryFat.fatPct).toFixed(1)}%)
                </span>
              </div>
            </div>
          </>
        ) : (
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Faltan datos de peso, talla o pliegues del método seleccionado para estimar el desglose (—).
          </p>
        )}
      </div>

      {/* Adiposidad y Proporciones Corporales (4 tarjetas) */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
        <div className="glass-panel p-3 rounded-2xl border border-slate-200 dark:border-slate-800 flex flex-col justify-between gap-1.5 min-w-0">
          <div className="flex items-start justify-between gap-1">
            <span className="text-[10px] font-semibold text-slate-500 dark:text-slate-400 leading-tight">
              Suma 6 Pliegues
            </span>
            {showHelp && (
              <IndicatorHelpButton
                ariaLabel="Ayuda sobre Suma 6 Pliegues"
                onClick={() =>
                  triggerHelp({ key: 'sum6', isMissing: results.sum6 === undefined })
                }
              />
            )}
          </div>
          <div className="space-y-1">
            <span className="font-mono font-bold text-slate-900 dark:text-white text-sm block">
              {results.sum6 !== undefined ? `${results.sum6} mm` : '—'}
            </span>
            <DeltaPill text={sum6Delta} compact />
          </div>
        </div>

        <div className="glass-panel p-3 rounded-2xl border border-slate-200 dark:border-slate-800 flex flex-col justify-between gap-1.5 min-w-0">
          <div className="flex items-start justify-between gap-1">
            <span className="text-[10px] font-semibold text-slate-500 dark:text-slate-400 leading-tight">
              Suma 8 Pliegues
            </span>
            {showHelp && (
              <IndicatorHelpButton
                ariaLabel="Ayuda sobre Suma 8 Pliegues"
                onClick={() =>
                  triggerHelp({ key: 'sum8', isMissing: results.sum8 === undefined })
                }
              />
            )}
          </div>
          <div className="space-y-1">
            <span className="font-mono font-bold text-slate-900 dark:text-white text-sm block">
              {results.sum8 !== undefined ? `${results.sum8} mm` : '—'}
            </span>
            <DeltaPill text={sum8Delta} compact />
          </div>
        </div>

        <div className="glass-panel p-3 rounded-2xl border border-slate-200 dark:border-slate-800 flex flex-col justify-between gap-1.5 min-w-0">
          <div className="flex items-start justify-between gap-1">
            <span className="text-[10px] font-semibold text-slate-500 dark:text-slate-400 leading-tight">
              Índice Cint/Cad
            </span>
            {showHelp && (
              <IndicatorHelpButton
                ariaLabel="Ayuda sobre Índice Cintura/Cadera"
                onClick={() =>
                  triggerHelp({
                    key: 'waistHipRatio',
                    isMissing: results.waistHipRatio === undefined,
                  })
                }
              />
            )}
          </div>
          <div className="space-y-1">
            <span className="font-mono font-bold text-slate-900 dark:text-white text-sm block">
              {results.waistHipRatio ?? '—'}
            </span>
            <DeltaPill text={whrDelta} compact />
          </div>
        </div>

        <div className="glass-panel p-3 rounded-2xl border border-slate-200 dark:border-slate-800 flex flex-col justify-between gap-1.5 min-w-0">
          <div className="flex items-start justify-between gap-1">
            <span className="text-[10px] font-semibold text-slate-500 dark:text-slate-400 leading-tight">
              Cint/Estatura (ICE)
            </span>
            {showHelp && (
              <IndicatorHelpButton
                ariaLabel="Ayuda sobre Índice Cintura/Estatura (ICE)"
                onClick={() =>
                  triggerHelp({
                    key: 'waistHeightRatio',
                    isMissing: results.waistHeightRatio === undefined,
                  })
                }
              />
            )}
          </div>
          <div className="space-y-1">
            <span className="font-mono font-bold text-slate-900 dark:text-white text-sm block">
              {results.waistHeightRatio ?? '—'}
            </span>
            <DeltaPill text={whtrDelta} compact />
          </div>
        </div>
      </div>

      {/* Desarrollo Muscular Regional (3 tarjetas) */}
      <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
        <div className="glass-panel p-3 rounded-2xl border border-slate-200 dark:border-slate-800 flex flex-col justify-between gap-1.5 min-w-0">
          <div className="flex items-start justify-between gap-1">
            <span className="text-[10px] font-semibold text-slate-500 dark:text-slate-400 leading-tight">
              Área Musc. Brazo
            </span>
            {showHelp && (
              <IndicatorHelpButton
                ariaLabel="Ayuda sobre Área Muscular de Brazo (AMB)"
                onClick={() =>
                  triggerHelp({
                    key: 'armMuscleArea',
                    isMissing: results.armMuscleArea === undefined,
                  })
                }
              />
            )}
          </div>
          <div className="space-y-1">
            <span className="font-mono font-bold text-slate-900 dark:text-white text-sm block">
              {results.armMuscleArea !== undefined ? `${results.armMuscleArea} cm²` : '—'}
            </span>
            <DeltaPill text={ambDelta} compact />
          </div>
        </div>

        <div className="glass-panel p-3 rounded-2xl border border-slate-200 dark:border-slate-800 flex flex-col justify-between gap-1.5 min-w-0">
          <div className="flex items-start justify-between gap-1">
            <span className="text-[10px] font-semibold text-slate-500 dark:text-slate-400 leading-tight">
              Brazo Corregido
            </span>
            {showHelp && (
              <IndicatorHelpButton
                ariaLabel="Ayuda sobre perímetros corregidos por pliegue"
                onClick={() =>
                  triggerHelp({
                    key: 'correctedGirths',
                    isMissing: results.correctedArm === undefined,
                  })
                }
              />
            )}
          </div>
          <div className="space-y-1">
            <span className="font-mono font-bold text-slate-900 dark:text-white text-sm block">
              {results.correctedArm !== undefined ? `${results.correctedArm} cm` : '—'}
            </span>
            <DeltaPill text={corrArmDelta} compact />
          </div>
        </div>

        <div className="glass-panel p-3 rounded-2xl border border-slate-200 dark:border-slate-800 flex flex-col justify-between gap-1.5 min-w-0 col-span-2 sm:col-span-1">
          <div className="flex items-start justify-between gap-1">
            <span className="text-[10px] font-semibold text-slate-500 dark:text-slate-400 leading-tight">
              Pantorrilla Corregida
            </span>
            {showHelp && (
              <IndicatorHelpButton
                ariaLabel="Ayuda sobre perímetros corregidos por pliegue"
                onClick={() =>
                  triggerHelp({
                    key: 'correctedGirths',
                    isMissing: results.correctedCalf === undefined,
                  })
                }
              />
            )}
          </div>
          <div className="space-y-1">
            <span className="font-mono font-bold text-slate-900 dark:text-white text-sm block">
              {results.correctedCalf !== undefined ? `${results.correctedCalf} cm` : '—'}
            </span>
            <DeltaPill text={corrCalfDelta} compact />
          </div>
        </div>
      </div>
    </div>
  );
};
