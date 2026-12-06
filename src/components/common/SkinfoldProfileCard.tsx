import React from 'react';
import { BarChart3 } from 'lucide-react';
import { Finals, SkinfoldDistribution, VariableKey } from '../../types';
import { VARIABLES } from '../../domain/variables';
import { calculateDelta, formatSignedDelta } from '../../utils/calculator';
import { IndicatorHelpButton } from './IndicatorHelpSheet';
import { IndicatorHelpTrigger } from './MeasurementSummaryCards';

const TRUNK_SKINFOLD_KEYS = new Set<VariableKey>([
  'subscapular',
  'iliacCrest',
  'supraspinale',
  'abdominal',
]);

const SKINFOLD_VARIABLES = VARIABLES.filter((v) => v.group === 'skinfold');

export interface SkinfoldProfileCardProps {
  finals: Finals;
  previousFinals?: Finals;
  previousDate?: string;
  distribution?: SkinfoldDistribution;
  showHelp?: boolean;
  onOpenHelp?: (trigger: IndicatorHelpTrigger) => void;
}

export const SkinfoldProfileCard: React.FC<SkinfoldProfileCardProps> = ({
  finals,
  previousFinals,
  previousDate,
  distribution,
  showHelp = false,
  onOpenHelp,
}) => {
  const rows = SKINFOLD_VARIABLES.map((v) => {
    const current = finals[v.key];
    const previous = previousFinals?.[v.key];
    const delta = formatSignedDelta(calculateDelta(current, previous, 1), 'mm', 1);
    const region = TRUNK_SKINFOLD_KEYS.has(v.key) ? 'Tronco' : 'Extrem.';
    return {
      key: v.key,
      label: v.label,
      region,
      current,
      previous,
      delta,
    };
  });

  const hasAnySkinfold = rows.some((r) => r.current !== undefined);

  const maxMm = Math.max(
    20,
    ...rows.flatMap((r) => [r.current ?? 0, r.previous ?? 0])
  );

  return (
    <div className="glass-panel p-4 rounded-2xl border border-slate-200 dark:border-slate-800 space-y-3.5">
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2 min-w-0">
          <BarChart3 className="w-4 h-4 text-purple-400 shrink-0" aria-hidden="true" />
          <h3 className="text-xs font-bold uppercase tracking-wider text-slate-700 dark:text-slate-300 truncate">
            Perfil de Pliegues Cutáneos (8 sitios)
          </h3>
        </div>
        {showHelp && onOpenHelp && (
          <IndicatorHelpButton
            ariaLabel="Ayuda sobre el perfil de 8 pliegues y distribución corporal"
            onClick={() =>
              onOpenHelp({
                key: 'skinfoldProfile',
                isMissing: !hasAnySkinfold || !distribution,
              })
            }
          />
        )}
      </div>

      {/* Distribución Tronco vs Extremidades */}
      {distribution ? (
        <div className="p-3 rounded-xl bg-slate-50/90 dark:bg-slate-900/70 border border-slate-200/80 dark:border-slate-800 space-y-2">
          <div className="flex flex-wrap items-center justify-between gap-1 text-[11px]">
            <span className="font-semibold text-slate-700 dark:text-slate-200">
              Distribución Tronco vs. Extremidades
            </span>
            <span className="font-mono text-slate-500 dark:text-slate-400">
              Total: {distribution.totalMm} mm
            </span>
          </div>
          <div className="w-full h-2.5 rounded-full overflow-hidden flex bg-slate-200 dark:bg-slate-800">
            <div
              className="bg-purple-500 h-full transition-all"
              style={{ width: `${distribution.trunkPct}%` }}
            />
            <div className="bg-sky-500 h-full flex-1 transition-all" />
          </div>
          <div className="flex flex-wrap justify-between gap-2 text-[10px] text-slate-600 dark:text-slate-300">
            <span className="inline-flex items-center gap-1.5">
              <span className="w-2 h-2 rounded-full bg-purple-500 shrink-0" />
              Tronco: <strong className="font-mono">{distribution.trunkMm} mm</strong> (
              {distribution.trunkPct}%)
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="w-2 h-2 rounded-full bg-sky-500 shrink-0" />
              Extremidades:{' '}
              <strong className="font-mono">{distribution.extremityMm} mm</strong> (
              {distribution.extremityPct}%)
            </span>
          </div>
        </div>
      ) : (
        <p className="text-[11px] text-slate-500 dark:text-slate-400">
          El balance Tronco vs. Extremidades se muestra cuando están registrados los 8 pliegues cutáneos.
        </p>
      )}

      {/* Barras comparativas por sitio */}
      {hasAnySkinfold ? (
        <div className="space-y-2.5">
          {previousFinals && (
            <div className="flex items-center gap-3 text-[10px] text-slate-500 dark:text-slate-400">
              <span className="inline-flex items-center gap-1.5">
                <span className="w-2.5 h-1.5 rounded-full bg-purple-500 inline-block" />
                Actual
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="w-2.5 h-1.5 rounded-full bg-slate-400/70 dark:bg-slate-600 inline-block" />
                Anterior{previousDate ? ` (${previousDate})` : ''}
              </span>
            </div>
          )}

          <div className="space-y-2">
            {rows.map((row) => {
              const currentPct =
                row.current !== undefined ? Math.min(100, (row.current / maxMm) * 100) : 0;
              const prevPct =
                row.previous !== undefined ? Math.min(100, (row.previous / maxMm) * 100) : 0;
              const isTrunk = row.region === 'Tronco';

              return (
                <div key={row.key} className="space-y-1">
                  <div className="flex items-center justify-between gap-2 text-[11px]">
                    <div className="flex items-center gap-1.5 min-w-0">
                      <span className="text-slate-700 dark:text-slate-200 font-medium truncate">
                        {row.label}
                      </span>
                      <span
                        className={`text-[9px] px-1.5 py-0.2 rounded font-semibold shrink-0 ${
                          isTrunk
                            ? 'bg-purple-500/10 text-purple-600 dark:text-purple-300'
                            : 'bg-sky-500/10 text-sky-600 dark:text-sky-300'
                        }`}
                      >
                        {row.region}
                      </span>
                    </div>

                    <div className="flex items-center gap-2 shrink-0 font-mono">
                      {row.delta && (
                        <span className="text-[10px] text-slate-500 dark:text-slate-400">
                          {row.delta}
                        </span>
                      )}
                      <span className="font-bold text-slate-900 dark:text-white min-w-[3.6rem] text-right">
                        {row.current !== undefined ? `${row.current} mm` : '—'}
                      </span>
                    </div>
                  </div>

                  <div className="space-y-0.5">
                    <div className="w-full h-2 rounded-full bg-slate-100 dark:bg-slate-800/90 overflow-hidden">
                      {row.current !== undefined && (
                        <div
                          className={`h-full rounded-full transition-all ${
                            isTrunk ? 'bg-purple-500/90' : 'bg-sky-500/90'
                          }`}
                          style={{ width: `${Math.max(2, currentPct)}%` }}
                        />
                      )}
                    </div>
                    {previousFinals && row.previous !== undefined && (
                      <div className="w-full h-1 rounded-full bg-slate-100/70 dark:bg-slate-800/50 overflow-hidden">
                        <div
                          className="h-full rounded-full bg-slate-400/75 dark:bg-slate-500/80 transition-all"
                          style={{ width: `${Math.max(2, prevPct)}%` }}
                        />
                      </div>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      ) : (
        <p className="text-xs text-slate-500 dark:text-slate-400">
          No hay pliegues cutáneos registrados en esta consulta.
        </p>
      )}
    </div>
  );
};
