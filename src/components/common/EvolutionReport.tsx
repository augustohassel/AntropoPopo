import React, { useEffect, useMemo, useState } from 'react';
import {
  LineChart,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
  ResponsiveContainer,
} from 'recharts';
import { Activity, ArrowRightLeft, Info, PlusCircle, RotateCcw } from 'lucide-react';
import { Measurement, Patient } from '../../types';
import {
  buildEvolutionData,
  compareEvolutionPoints,
  formatSignedDelta,
} from '../../utils/calculator';
import { useTheme } from '../../context/ThemeContext';
import { IndicatorHelpKey } from '../../domain/indicatorHelp';
import { IndicatorHelpButton, IndicatorHelpSheet } from './IndicatorHelpSheet';

export interface EvolutionReportProps {
  measurements: Measurement[];
  patient: Patient;
  onNewMeasurement?: () => void;
  emptyStateDescription?: string;
  showHelp?: boolean;
}

export const EvolutionReport: React.FC<EvolutionReportProps> = ({
  measurements,
  patient,
  onNewMeasurement,
  emptyStateDescription,
  showHelp = false,
}) => {
  const { theme } = useTheme();
  const isDark = theme === 'dark';
  const [activeHelp, setActiveHelp] = useState<{
    key: IndicatorHelpKey;
    isMissing?: boolean;
  } | null>(null);

  const evolutionData = useMemo(
    () => buildEvolutionData(measurements, patient),
    [measurements, patient]
  );

  const firstId = evolutionData[0]?.id ?? '';
  const lastId = evolutionData[evolutionData.length - 1]?.id ?? '';

  const [fromId, setFromId] = useState<string>(firstId);
  const [toId, setToId] = useState<string>(lastId);

  // Reiniciar selectores cuando cambia el paciente o la serie de mediciones queda desactualizada
  useEffect(() => {
    const hasFrom = evolutionData.some((p) => p.id === fromId);
    const hasTo = evolutionData.some((p) => p.id === toId);
    if (!hasFrom) {
      setFromId(firstId);
    }
    if (!hasTo) {
      setToId(lastId);
    }
  }, [evolutionData, firstId, lastId, fromId, toId, patient.id]);

  // Reset limpio al cambiar explícitamente de paciente
  useEffect(() => {
    setFromId(firstId);
    setToId(lastId);
  }, [patient.id, firstId, lastId]);

  const effectiveFromPoint =
    evolutionData.find((p) => p.id === fromId) ?? evolutionData[0];
  const effectiveToPoint =
    evolutionData.find((p) => p.id === toId) ??
    evolutionData[evolutionData.length - 1];

  const comparison = useMemo(
    () => compareEvolutionPoints(effectiveFromPoint, effectiveToPoint),
    [effectiveFromPoint, effectiveToPoint]
  );

  const isCustomSelection =
    evolutionData.length >= 2 &&
    (effectiveFromPoint?.id !== firstId || effectiveToPoint?.id !== lastId);

  const gridStroke = isDark ? '#1e293b' : '#e2e8f0';
  const axisStroke = isDark ? '#64748b' : '#94a3b8';
  const tooltipStyle = {
    backgroundColor: isDark ? '#0f172a' : '#ffffff',
    border: `1px solid ${isDark ? '#334155' : '#e2e8f0'}`,
    borderRadius: '12px',
    fontSize: '11px',
    color: isDark ? '#ffffff' : '#0f172a',
    boxShadow: '0 4px 14px rgba(0, 0, 0, 0.08)',
  };

  const countValid = (
    key:
      | 'peso'
      | 'grasaPct'
      | 'grasaKg'
      | 'magraKg'
      | 'suma6'
      | 'cintura'
      | 'brazoCorregido'
      | 'pantorrillaCorregida'
  ) => evolutionData.filter((d) => d[key] !== undefined).length;

  const hasWeightData = countValid('peso') >= 2;
  const hasCompositionKgData =
    countValid('grasaKg') >= 2 || countValid('magraKg') >= 2;
  const hasFatPctData = countValid('grasaPct') >= 2;
  const hasSum6Data = countValid('suma6') >= 2;
  const hasGirthsData =
    countValid('cintura') >= 2 ||
    countValid('brazoCorregido') >= 2 ||
    countValid('pantorrillaCorregida') >= 2;

  const comparisonRows = comparison
    ? [
        {
          label: 'Peso Corporal',
          unit: 'kg',
          metric: comparison.peso,
          decimals: 1,
        },
        {
          label: '% Grasa Corporal',
          unit: '%',
          metric: comparison.grasaPct,
          decimals: 1,
        },
        {
          label: 'Masa Grasa',
          unit: 'kg',
          metric: comparison.grasaKg,
          decimals: 1,
        },
        {
          label: 'Masa Magra',
          unit: 'kg',
          metric: comparison.magraKg,
          decimals: 1,
        },
        {
          label: 'Suma 6 Pliegues',
          unit: 'mm',
          metric: comparison.suma6,
          decimals: 1,
        },
        {
          label: 'Suma 8 Pliegues',
          unit: 'mm',
          metric: comparison.suma8,
          decimals: 1,
        },
        {
          label: 'Cintura (mínima)',
          unit: 'cm',
          metric: comparison.cintura,
          decimals: 1,
        },
        {
          label: 'Brazo Corregido',
          unit: 'cm',
          metric: comparison.brazoCorregido,
          decimals: 1,
        },
        {
          label: 'Pantorrilla Corregida',
          unit: 'cm',
          metric: comparison.pantorrillaCorregida,
          decimals: 1,
        },
      ]
    : [];

  const formatMetricVal = (val: number | undefined, unit: string) => {
    if (val === undefined) return '—';
    return unit === '%' ? `${val}%` : `${val} ${unit}`;
  };

  return (
    <>
      {evolutionData.length < 2 ? (
        <div className="glass-panel p-6 rounded-2xl border border-slate-200 dark:border-slate-800 text-center space-y-3">
          <Activity className="w-8 h-8 text-brand-400 mx-auto" />
          <p className="text-sm font-semibold text-slate-900 dark:text-white">
            Se requiere más de una medición para ver gráficos de evolución.
          </p>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            {emptyStateDescription ||
              'Registrá al menos dos consultas para poder comparar los cambios corporales a lo largo del tiempo.'}
          </p>
          {showHelp && (
            <div className="flex justify-center pt-1">
              <button
                type="button"
                aria-label="Ayuda sobre cómo leer los gráficos de evolución"
                onClick={() =>
                  setActiveHelp({ key: 'evolutionComparison', isMissing: true })
                }
                className="inline-flex items-center gap-1.5 text-xs font-semibold text-brand-500 dark:text-brand-400 hover:underline focus:outline-none focus-visible:ring-2 focus-visible:ring-brand-500/60 rounded-lg px-2 py-1"
              >
                <Info className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                <span>¿Cómo se leen los gráficos de evolución?</span>
              </button>
            </div>
          )}
          {onNewMeasurement && (
            <div className="pt-2">
              <button
                type="button"
                onClick={onNewMeasurement}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-brand-500 text-slate-950 font-bold text-xs hover:bg-brand-400 shadow-md shadow-brand-500/20 transition-all"
              >
                <PlusCircle className="w-4 h-4" />
                <span>Cargar nueva medición</span>
              </button>
            </div>
          )}
        </div>
      ) : (
        <div className="space-y-4">
          {/* Comparador Flexible de Consultas (A vs. B) */}
          {comparison && (
            <div className="glass-panel p-4 rounded-2xl border border-slate-200 dark:border-slate-800 space-y-3 text-xs">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <ArrowRightLeft
                    className="w-4 h-4 text-brand-400 shrink-0"
                    aria-hidden="true"
                  />
                  <h4 className="font-bold text-slate-900 dark:text-white uppercase tracking-wider text-[11px]">
                    Comparador de Consultas (A vs. B)
                  </h4>
                  {comparison.daysBetween !== undefined && (
                    <span className="text-[10px] font-mono px-2 py-0.5 rounded-full bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 border border-slate-200 dark:border-slate-700/80">
                      {comparison.daysBetween === 0
                        ? 'Mismo día'
                        : `${comparison.daysBetween} días`}
                    </span>
                  )}
                </div>

                <div className="flex items-center gap-1.5">
                  {isCustomSelection && (
                    <button
                      type="button"
                      onClick={() => {
                        setFromId(firstId);
                        setToId(lastId);
                      }}
                      className="inline-flex items-center gap-1 text-[11px] font-semibold text-slate-500 dark:text-slate-400 hover:text-brand-500 dark:hover:text-brand-400 px-2 py-1 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
                    >
                      <RotateCcw className="w-3 h-3" aria-hidden="true" />
                      <span>1ra vs. Última</span>
                    </button>
                  )}
                  {showHelp && (
                    <IndicatorHelpButton
                      ariaLabel="Ayuda sobre el comparador flexible de consultas"
                      onClick={() =>
                        setActiveHelp({
                          key: 'evolutionComparison',
                          isMissing: comparisonRows.every(
                            (r) => r.metric.diff === undefined
                          ),
                        })
                      }
                    />
                  )}
                </div>
              </div>

              {/* Selectores Consulta A y Consulta B */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                <label className="flex flex-col gap-1">
                  <span className="text-[10px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                    Consulta Base (A)
                  </span>
                  <select
                    value={effectiveFromPoint?.id ?? ''}
                    onChange={(e) => setFromId(e.target.value)}
                    className="bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 text-xs text-slate-900 dark:text-white rounded-xl px-3 py-2 focus:outline-none focus:border-brand-500"
                  >
                    {evolutionData.map((pt, idx) => (
                      <option key={pt.id} value={pt.id}>
                        #{idx + 1} · {pt.dateLabel}
                      </option>
                    ))}
                  </select>
                </label>

                <label className="flex flex-col gap-1">
                  <span className="text-[10px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                    Consulta Objetivo (B)
                  </span>
                  <select
                    value={effectiveToPoint?.id ?? ''}
                    onChange={(e) => setToId(e.target.value)}
                    className="bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 text-xs text-slate-900 dark:text-white rounded-xl px-3 py-2 focus:outline-none focus:border-brand-500"
                  >
                    {evolutionData.map((pt, idx) => (
                      <option key={pt.id} value={pt.id}>
                        #{idx + 1} · {pt.dateLabel}
                      </option>
                    ))}
                  </select>
                </label>
              </div>

              <div className="overflow-x-auto">
                <table className="w-full text-left">
                  <thead>
                    <tr className="border-b border-slate-200 dark:border-slate-800 text-[10px] text-slate-400 dark:text-slate-500">
                      <th className="pb-1.5 pr-2 font-semibold">Métrica</th>
                      <th className="pb-1.5 px-2 font-semibold text-right whitespace-nowrap">
                        A ({comparison.fromDate})
                      </th>
                      <th className="pb-1.5 px-2 font-semibold text-right whitespace-nowrap">
                        B ({comparison.toDate})
                      </th>
                      <th className="pb-1.5 pl-2 font-semibold text-right whitespace-nowrap">
                        Δ (B − A)
                      </th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-200 dark:divide-slate-800/50 font-mono">
                    {comparisonRows.map((row) => {
                      const deltaText = formatSignedDelta(
                        row.metric.diff,
                        row.unit,
                        row.decimals
                      );
                      return (
                        <tr
                          key={row.label}
                          className="hover:bg-slate-100/60 dark:hover:bg-slate-900/40"
                        >
                          <td className="py-2 pr-2 text-slate-700 dark:text-slate-300 font-sans">
                            {row.label}
                          </td>
                          <td className="py-2 px-2 text-right text-slate-500 dark:text-slate-400 whitespace-nowrap">
                            {formatMetricVal(row.metric.first, row.unit)}
                          </td>
                          <td className="py-2 px-2 text-right text-slate-900 dark:text-white font-bold whitespace-nowrap">
                            {formatMetricVal(row.metric.last, row.unit)}
                          </td>
                          <td className="py-2 pl-2 text-right whitespace-nowrap">
                            {deltaText ? (
                              <span className="inline-block px-2 py-0.5 rounded-full bg-slate-100 dark:bg-slate-800/90 text-slate-700 dark:text-slate-200 border border-slate-200 dark:border-slate-700/70 text-[11px] font-semibold">
                                {deltaText}
                              </span>
                            ) : (
                              <span className="text-slate-400 dark:text-slate-500">
                                —
                              </span>
                            )}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* Grilla responsive de curvas evolutivas */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            {/* 1. Peso Corporal */}
            <div className="glass-panel p-4 rounded-2xl border border-slate-200 dark:border-slate-800 space-y-3">
              <div className="flex items-center justify-between gap-2">
                <h3 className="text-xs font-bold text-slate-900 dark:text-white uppercase tracking-wider">
                  Evolución del Peso Corporal (kg)
                </h3>
                {showHelp && (
                  <IndicatorHelpButton
                    ariaLabel="Ayuda sobre la evolución del peso corporal"
                    onClick={() =>
                      setActiveHelp({
                        key: 'evolutionWeight',
                        isMissing: !hasWeightData,
                      })
                    }
                  />
                )}
              </div>
              {hasWeightData ? (
                <div className="h-52 w-full">
                  <ResponsiveContainer width="100%" height="100%">
                    <LineChart data={evolutionData}>
                      <CartesianGrid strokeDasharray="3 3" stroke={gridStroke} />
                      <XAxis dataKey="dateLabel" stroke={axisStroke} fontSize={10} />
                      <YAxis domain={['auto', 'auto']} stroke={axisStroke} fontSize={10} />
                      <Tooltip contentStyle={tooltipStyle} />
                      <Line
                        type="monotone"
                        dataKey="peso"
                        name="Peso (kg)"
                        stroke="#06c4ae"
                        strokeWidth={2.5}
                        connectNulls
                        dot={{ r: 4, fill: '#06c4ae' }}
                      />
                    </LineChart>
                  </ResponsiveContainer>
                </div>
              ) : (
                <p className="text-xs text-slate-500 dark:text-slate-400 py-8 text-center">
                  Se requieren al menos dos consultas con peso corporal registrado.
                </p>
              )}
            </div>

            {/* 2. Masa Grasa vs. Masa Magra (kg) */}
            <div className="glass-panel p-4 rounded-2xl border border-slate-200 dark:border-slate-800 space-y-3">
              <div className="flex items-center justify-between gap-2">
                <h3 className="text-xs font-bold text-slate-900 dark:text-white uppercase tracking-wider">
                  Masa Grasa vs. Masa Magra (kg)
                </h3>
                {showHelp && (
                  <IndicatorHelpButton
                    ariaLabel="Ayuda sobre la evolución de masa grasa vs. masa magra"
                    onClick={() =>
                      setActiveHelp({
                        key: 'evolutionFatVsLean',
                        isMissing: !hasCompositionKgData,
                      })
                    }
                  />
                )}
              </div>
              {hasCompositionKgData ? (
                <div className="h-52 w-full">
                  <ResponsiveContainer width="100%" height="100%">
                    <LineChart data={evolutionData}>
                      <CartesianGrid strokeDasharray="3 3" stroke={gridStroke} />
                      <XAxis dataKey="dateLabel" stroke={axisStroke} fontSize={10} />
                      <YAxis domain={['auto', 'auto']} stroke={axisStroke} fontSize={10} />
                      <Tooltip contentStyle={tooltipStyle} />
                      <Legend wrapperStyle={{ fontSize: '11px' }} />
                      <Line
                        type="monotone"
                        dataKey="magraKg"
                        name="Masa Magra (kg)"
                        stroke="#06c4ae"
                        strokeWidth={2.5}
                        connectNulls
                        dot={{ r: 3.5, fill: '#06c4ae' }}
                      />
                      <Line
                        type="monotone"
                        dataKey="grasaKg"
                        name="Masa Grasa (kg)"
                        stroke="#f43f5e"
                        strokeWidth={2.5}
                        connectNulls
                        dot={{ r: 3.5, fill: '#f43f5e' }}
                      />
                    </LineChart>
                  </ResponsiveContainer>
                </div>
              ) : (
                <p className="text-xs text-slate-500 dark:text-slate-400 py-8 text-center">
                  Se requieren al menos dos consultas con composición corporal estimada.
                </p>
              )}
            </div>

            {/* 3. % Graso */}
            <div className="glass-panel p-4 rounded-2xl border border-slate-200 dark:border-slate-800 space-y-3">
              <div className="flex items-center justify-between gap-2">
                <h3 className="text-xs font-bold text-slate-900 dark:text-white uppercase tracking-wider">
                  Evolución del % Graso
                </h3>
                {showHelp && (
                  <IndicatorHelpButton
                    ariaLabel="Ayuda sobre la evolución del porcentaje graso"
                    onClick={() =>
                      setActiveHelp({
                        key: 'evolutionFatPct',
                        isMissing: !hasFatPctData,
                      })
                    }
                  />
                )}
              </div>
              {hasFatPctData ? (
                <div className="h-52 w-full">
                  <ResponsiveContainer width="100%" height="100%">
                    <LineChart data={evolutionData}>
                      <CartesianGrid strokeDasharray="3 3" stroke={gridStroke} />
                      <XAxis dataKey="dateLabel" stroke={axisStroke} fontSize={10} />
                      <YAxis domain={['auto', 'auto']} stroke={axisStroke} fontSize={10} />
                      <Tooltip contentStyle={tooltipStyle} />
                      <Line
                        type="monotone"
                        dataKey="grasaPct"
                        name="% Grasa"
                        stroke="#f43f5e"
                        strokeWidth={2.5}
                        connectNulls
                        dot={{ r: 4, fill: '#f43f5e' }}
                      />
                    </LineChart>
                  </ResponsiveContainer>
                </div>
              ) : (
                <p className="text-xs text-slate-500 dark:text-slate-400 py-8 text-center">
                  Se requieren al menos dos consultas con porcentaje graso calculado.
                </p>
              )}
            </div>

            {/* 4. Suma 6 Pliegues */}
            <div className="glass-panel p-4 rounded-2xl border border-slate-200 dark:border-slate-800 space-y-3">
              <div className="flex items-center justify-between gap-2">
                <h3 className="text-xs font-bold text-slate-900 dark:text-white uppercase tracking-wider">
                  Evolución Suma 6 Pliegues (mm)
                </h3>
                {showHelp && (
                  <IndicatorHelpButton
                    ariaLabel="Ayuda sobre la evolución de la suma de 6 pliegues"
                    onClick={() =>
                      setActiveHelp({
                        key: 'evolutionSum6',
                        isMissing: !hasSum6Data,
                      })
                    }
                  />
                )}
              </div>
              {hasSum6Data ? (
                <div className="h-52 w-full">
                  <ResponsiveContainer width="100%" height="100%">
                    <LineChart data={evolutionData}>
                      <CartesianGrid strokeDasharray="3 3" stroke={gridStroke} />
                      <XAxis dataKey="dateLabel" stroke={axisStroke} fontSize={10} />
                      <YAxis domain={['auto', 'auto']} stroke={axisStroke} fontSize={10} />
                      <Tooltip contentStyle={tooltipStyle} />
                      <Line
                        type="monotone"
                        dataKey="suma6"
                        name="Suma 6 (mm)"
                        stroke="#a855f7"
                        strokeWidth={2.5}
                        connectNulls
                        dot={{ r: 4, fill: '#a855f7' }}
                      />
                    </LineChart>
                  </ResponsiveContainer>
                </div>
              ) : (
                <p className="text-xs text-slate-500 dark:text-slate-400 py-8 text-center">
                  Se requieren al menos dos consultas con los 6 pliegues completos.
                </p>
              )}
            </div>

            {/* 5. Perímetros Clave (cm) */}
            <div className="glass-panel p-4 rounded-2xl border border-slate-200 dark:border-slate-800 space-y-3 lg:col-span-2">
              <div className="flex items-center justify-between gap-2">
                <h3 className="text-xs font-bold text-slate-900 dark:text-white uppercase tracking-wider">
                  Evolución de Perímetros Clave (cm)
                </h3>
                {showHelp && (
                  <IndicatorHelpButton
                    ariaLabel="Ayuda sobre la evolución de perímetros clave"
                    onClick={() =>
                      setActiveHelp({
                        key: 'evolutionGirths',
                        isMissing: !hasGirthsData,
                      })
                    }
                  />
                )}
              </div>
              {hasGirthsData ? (
                <div className="h-56 w-full">
                  <ResponsiveContainer width="100%" height="100%">
                    <LineChart data={evolutionData}>
                      <CartesianGrid strokeDasharray="3 3" stroke={gridStroke} />
                      <XAxis dataKey="dateLabel" stroke={axisStroke} fontSize={10} />
                      <YAxis domain={['auto', 'auto']} stroke={axisStroke} fontSize={10} />
                      <Tooltip contentStyle={tooltipStyle} />
                      <Legend wrapperStyle={{ fontSize: '11px' }} />
                      <Line
                        type="monotone"
                        dataKey="cintura"
                        name="Cintura (cm)"
                        stroke="#f59e0b"
                        strokeWidth={2.2}
                        connectNulls
                        dot={{ r: 3.5, fill: '#f59e0b' }}
                      />
                      <Line
                        type="monotone"
                        dataKey="brazoCorregido"
                        name="Brazo corr. (cm)"
                        stroke="#38bdf8"
                        strokeWidth={2.2}
                        connectNulls
                        dot={{ r: 3.5, fill: '#38bdf8' }}
                      />
                      <Line
                        type="monotone"
                        dataKey="pantorrillaCorregida"
                        name="Pantorrilla corr. (cm)"
                        stroke="#10b981"
                        strokeWidth={2.2}
                        connectNulls
                        dot={{ r: 3.5, fill: '#10b981' }}
                      />
                    </LineChart>
                  </ResponsiveContainer>
                </div>
              ) : (
                <p className="text-xs text-slate-500 dark:text-slate-400 py-6 text-center">
                  Se requieren al menos dos consultas con cintura o perímetros corregidos disponibles.
                </p>
              )}
            </div>
          </div>
        </div>
      )}

      {showHelp && (
        <IndicatorHelpSheet
          helpKey={activeHelp?.key ?? null}
          isMissing={activeHelp?.isMissing}
          onClose={() => setActiveHelp(null)}
        />
      )}
    </>
  );
};
