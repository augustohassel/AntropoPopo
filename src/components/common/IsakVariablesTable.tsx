import React from 'react';
import { Pencil } from 'lucide-react';
import { Finals, Takes, VariableGroup } from '../../types';
import { GROUP_LABELS, VARIABLES } from '../../domain/variables';
import { calculateDelta, formatSignedDelta } from '../../utils/calculator';
import { IndicatorHelpButton } from './IndicatorHelpSheet';
import { IndicatorHelpTrigger } from './MeasurementSummaryCards';

const GROUP_ORDER: VariableGroup[] = ['basic', 'diameter', 'girth', 'skinfold'];

export interface IsakVariablesTableProps {
  finals: Finals;
  previousFinals?: Finals;
  previousDate?: string;
  /** Solo para uso del profesional; nunca pasar en vistas de paciente */
  takes?: Takes;
  showTakesColumn?: boolean;
  onEditVariables?: () => void;
  showHelp?: boolean;
  onOpenHelp?: (trigger: IndicatorHelpTrigger) => void;
  title?: string;
}

export const IsakVariablesTable: React.FC<IsakVariablesTableProps> = ({
  finals,
  previousFinals,
  previousDate,
  takes,
  showTakesColumn = false,
  onEditVariables,
  showHelp = false,
  onOpenHelp,
  title = 'Variables Antropométricas (ISAK Nivel 1)',
}) => {
  const hasPrevious = Boolean(previousFinals);

  const groupedVariables = GROUP_ORDER.map((group) => ({
    group,
    label: GROUP_LABELS[group],
    items: VARIABLES.filter(
      (v) => v.group === group && finals[v.key] !== undefined
    ),
  })).filter((section) => section.items.length > 0);

  const isAllMissing = groupedVariables.length === 0;

  return (
    <div className="glass-panel p-4 rounded-2xl border border-slate-200 dark:border-slate-800 space-y-3">
      <div className="flex items-center justify-between gap-2">
        <h3 className="text-xs font-bold uppercase tracking-wider text-slate-700 dark:text-slate-300">
          {title}
        </h3>
        <div className="flex items-center gap-1.5 shrink-0">
          {onEditVariables && (
            <button
              type="button"
              onClick={onEditVariables}
              className="flex items-center gap-1 text-[11px] text-amber-500 dark:text-amber-400 hover:text-amber-600 dark:hover:text-amber-300 font-semibold px-2 py-0.5 rounded-lg hover:bg-amber-400/10 transition-colors"
              title="Editar valores de las variables"
            >
              <Pencil className="w-3 h-3" aria-hidden="true" />
              <span>Editar variables</span>
            </button>
          )}
          {showHelp && onOpenHelp && (
            <IndicatorHelpButton
              ariaLabel="Ayuda sobre variables antropométricas medidas (ISAK Nivel 1)"
              onClick={() =>
                onOpenHelp({
                  key: 'isakTable',
                  isMissing: isAllMissing,
                })
              }
            />
          )}
        </div>
      </div>

      {isAllMissing ? (
        <p className="text-xs text-slate-500 dark:text-slate-400">
          No hay variables registradas en esta consulta.
        </p>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="border-b border-slate-200 dark:border-slate-800 text-[11px] text-slate-400 dark:text-slate-500">
                <th className="pb-2 pr-2 font-semibold">Variable</th>
                {showTakesColumn && (
                  <th className="pb-2 px-2 font-semibold text-right whitespace-nowrap">
                    Tomas (T1/T2/T3)
                  </th>
                )}
                {hasPrevious && (
                  <th className="pb-2 px-2 font-semibold text-right whitespace-nowrap">
                    {previousDate ? `Ant. (${previousDate})` : 'Anterior'}
                  </th>
                )}
                <th className="pb-2 px-2 font-semibold text-right whitespace-nowrap">
                  {showTakesColumn ? 'Final' : 'Valor'}
                </th>
                {hasPrevious && (
                  <th className="pb-2 pl-2 font-semibold text-right whitespace-nowrap">
                    Δ
                  </th>
                )}
              </tr>
            </thead>
            <tbody>
              {groupedVariables.map((section) => (
                <React.Fragment key={section.group}>
                  <tr className="bg-slate-100/80 dark:bg-slate-900/70">
                    <td
                      colSpan={
                        2 +
                        (showTakesColumn ? 1 : 0) +
                        (hasPrevious ? 2 : 0)
                      }
                      className="py-1.5 px-2 text-[10px] font-bold uppercase tracking-wider text-brand-600 dark:text-brand-400"
                    >
                      {section.label}
                    </td>
                  </tr>
                  {section.items.map((v) => {
                    const finalVal = finals[v.key]!;
                    const prevVal = previousFinals?.[v.key];
                    const deltaText = hasPrevious
                      ? formatSignedDelta(
                          calculateDelta(finalVal, prevVal, 1),
                          '',
                          1
                        )
                      : undefined;
                    const rawTakes = showTakesColumn
                      ? (takes?.[v.key] ?? []).filter(
                          (t): t is number =>
                            typeof t === 'number' && !Number.isNaN(t) && t > 0
                        )
                      : [];

                    return (
                      <tr
                        key={v.key}
                        className="border-b border-slate-200/70 dark:border-slate-800/50 last:border-b-0 hover:bg-slate-100/60 dark:hover:bg-slate-900/40"
                      >
                        <td className="py-1.5 pr-2 text-slate-700 dark:text-slate-300">
                          {v.label}
                        </td>
                        {showTakesColumn && (
                          <td className="py-1.5 px-2 text-right font-mono text-[11px] text-slate-500 dark:text-slate-400 whitespace-nowrap">
                            {rawTakes.length > 0 ? rawTakes.join(' / ') : '—'}
                          </td>
                        )}
                        {hasPrevious && (
                          <td className="py-1.5 px-2 text-right font-mono text-slate-500 dark:text-slate-400 whitespace-nowrap">
                            {prevVal !== undefined ? `${prevVal} ${v.unit}` : '—'}
                          </td>
                        )}
                        <td className="py-1.5 px-2 text-right font-mono font-semibold text-slate-900 dark:text-white whitespace-nowrap">
                          {finalVal} {v.unit}
                        </td>
                        {hasPrevious && (
                          <td className="py-1.5 pl-2 text-right font-mono text-[11px] text-slate-600 dark:text-slate-300 whitespace-nowrap">
                            {deltaText ?? '—'}
                          </td>
                        )}
                      </tr>
                    );
                  })}
                </React.Fragment>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
};
