import React, { useId, useState } from 'react';
import { Somatotype } from '../../types';
import { SomatotypeTrajectoryPoint } from '../../utils/calculator';
import { useTheme } from '../../context/ThemeContext';
import { formatSomatotypeCategoryNote } from '../../domain/indicatorHelp';
import { IndicatorHelpButton, IndicatorHelpSheet } from './IndicatorHelpSheet';

interface SomatochartProps {
  current?: Somatotype;
  previous?: Somatotype[];
  /** Trayectoria cronológica ordenada hasta la consulta seleccionada */
  trajectory?: SomatotypeTrajectoryPoint[];
  size?: number;
  showLabels?: boolean;
  showHelp?: boolean;
  /** 'responsive' coloca la leyenda al costado en pantallas amplias; 'vertical' siempre debajo */
  legendLayout?: 'responsive' | 'vertical';
}

/**
 * Convierte coordenadas somatotípicas (X: ecto-endo, Y: 2*meso-(endo+ecto))
 * a coordenadas SVG (viewBox -100 a +100 en X, -100 a +100 en Y)
 */
function toSvgCoords(x: number, y: number): { cx: number; cy: number } {
  const scaleX = 8.8; // 80 / 9
  const scaleY = 6.2; // 80 / 13

  const cx = x * scaleX;
  const cy = -y * scaleY; // en SVG el eje Y positivo va hacia abajo
  return { cx, cy };
}

export const Somatochart: React.FC<SomatochartProps> = ({
  current,
  previous = [],
  trajectory,
  size = 320,
  showLabels = true,
  showHelp = false,
  legendLayout = 'responsive',
}) => {
  const { theme } = useTheme();
  const isDark = theme === 'dark';
  const uid = useId().replace(/:/g, '');
  const bgGradientId = `somatoBg-${uid}`;
  const glowFilterId = `somatoGlow-${uid}`;

  const [isHelpOpen, setIsHelpOpen] = useState(false);
  const [highlightedId, setHighlightedId] = useState<string | null>(null);

  // Normalizar secuencia cronológica de puntos a graficar
  const orderedPoints: SomatotypeTrajectoryPoint[] =
    trajectory && trajectory.length > 0
      ? trajectory
      : [
          ...previous.map((s, idx) => ({
            id: `prev-${idx}`,
            step: idx + 1,
            date: '',
            dateLabel: `Control #${idx + 1}`,
            somatotype: s,
            isCurrent: false,
          })),
          ...(current
            ? [
                {
                  id: 'current',
                  step: previous.length + 1,
                  date: '',
                  dateLabel: 'Actual',
                  somatotype: current,
                  isCurrent: true,
                },
              ]
            : []),
        ];

  const activeCurrent =
    current ?? orderedPoints.find((p) => p.isCurrent)?.somatotype;

  const plottedPoints = orderedPoints.map((pt) => ({
    ...pt,
    coords: toSvgCoords(pt.somatotype.x, pt.somatotype.y),
  }));

  const polylinePoints = plottedPoints
    .map((p) => `${p.coords.cx},${p.coords.cy}`)
    .join(' ');

  const showTrajectoryLegend = Boolean(trajectory && trajectory.length >= 2);

  return (
    <div
      className={`w-full ${
        showTrajectoryLegend && legendLayout === 'responsive'
          ? 'grid grid-cols-1 md:grid-cols-[minmax(0,260px)_1fr] lg:grid-cols-1 xl:grid-cols-[minmax(0,235px)_1fr] gap-4 items-center'
          : 'flex flex-col items-center gap-3'
      }`}
    >
      {/* Lienzo SVG + componentes */}
      <div className="flex flex-col items-center w-full">
        <div
          className="relative w-full aspect-square"
          style={{ maxWidth: size }}
        >
          <svg
            viewBox="-100 -100 200 200"
            className="w-full h-full drop-shadow-md select-none"
          >
            <defs>
              <radialGradient id={bgGradientId} cx="0%" cy="-30%" r="90%">
                <stop
                  offset="0%"
                  stopColor={isDark ? '#0f172a' : '#ffffff'}
                  stopOpacity="0.95"
                />
                <stop
                  offset="100%"
                  stopColor={isDark ? '#020617' : '#f1f5f9'}
                  stopOpacity="0.95"
                />
              </radialGradient>

              <filter
                id={glowFilterId}
                x="-25%"
                y="-25%"
                width="150%"
                height="150%"
              >
                <feGaussianBlur stdDeviation="2.5" result="blur" />
                <feComposite in="SourceGraphic" in2="blur" operator="over" />
              </filter>
            </defs>

            {/* Triángulo esférico de Reuleaux (perímetro clásico de Heath & Carter) */}
            <path
              d="M 0 -85 A 150 150 0 0 1 76 50 A 150 150 0 0 1 -76 50 A 150 150 0 0 1 0 -85 Z"
              fill={`url(#${bgGradientId})`}
              stroke={isDark ? '#334155' : '#cbd5e1'}
              strokeWidth="1.5"
            />

            {/* Sectores somatotípicos sutiles */}
            <path
              d="M 0 0 L 0 -85 M 0 0 L 76 50 M 0 0 L -76 50"
              stroke={isDark ? '#1e293b' : '#e2e8f0'}
              strokeWidth="1.2"
              strokeDasharray="3 3"
            />

            {/* Círculos concéntricos de referencia */}
            <circle
              cx="0"
              cy="0"
              r="30"
              fill="none"
              stroke={isDark ? '#1e293b' : '#e2e8f0'}
              strokeWidth="0.8"
            />
            <circle
              cx="0"
              cy="0"
              r="60"
              fill="none"
              stroke={isDark ? '#1e293b' : '#e2e8f0'}
              strokeWidth="0.8"
            />

            {/* Ejes principales X e Y */}
            <line
              x1="-80"
              y1="0"
              x2="80"
              y2="0"
              stroke={isDark ? '#475569' : '#94a3b8'}
              strokeWidth="1"
              strokeDasharray="2 2"
            />
            <line
              x1="0"
              y1="-85"
              x2="0"
              y2="70"
              stroke={isDark ? '#475569' : '#94a3b8'}
              strokeWidth="1"
              strokeDasharray="2 2"
            />

            {/* Etiquetas de los tres componentes extremos */}
            {showLabels && (
              <>
                <text
                  x="0"
                  y="-88"
                  textAnchor="middle"
                  fill="#38bdf8"
                  fontSize="7.5"
                  fontWeight="700"
                  className="tracking-wider"
                >
                  MESOMORFIA
                </text>
                <text
                  x="0"
                  y="-78"
                  textAnchor="middle"
                  fill="#64748b"
                  fontSize="5"
                >
                  (Robustez músculo-esquelética)
                </text>

                <text
                  x="-65"
                  y="62"
                  textAnchor="middle"
                  fill="#f43f5e"
                  fontSize="7.5"
                  fontWeight="700"
                  className="tracking-wider"
                >
                  ENDOMORFIA
                </text>
                <text
                  x="-65"
                  y="70"
                  textAnchor="middle"
                  fill="#64748b"
                  fontSize="5"
                >
                  (Adiposidad relativa)
                </text>

                <text
                  x="65"
                  y="62"
                  textAnchor="middle"
                  fill="#a855f7"
                  fontSize="7.5"
                  fontWeight="700"
                  className="tracking-wider"
                >
                  ECTOMORFIA
                </text>
                <text
                  x="65"
                  y="70"
                  textAnchor="middle"
                  fill="#64748b"
                  fontSize="5"
                >
                  (Linealidad relativa)
                </text>

                <text x="3" y="-3" fill="#64748b" fontSize="4.5">
                  (0,0)
                </text>
              </>
            )}

            {/* Trayectoria cronológica secuencial (#1 -> #2 -> ... -> actual) */}
            {plottedPoints.length >= 2 && (
              <polyline
                points={polylinePoints}
                fill="none"
                stroke="#06c4ae"
                strokeOpacity="0.75"
                strokeWidth="1.6"
                strokeDasharray="3 2.5"
                strokeLinejoin="round"
                strokeLinecap="round"
              />
            )}

            {/* Puntos históricos numerados */}
            {plottedPoints
              .filter((p) => !p.isCurrent)
              .map((pt) => {
                const isHighlighted = highlightedId === pt.id;
                return (
                  <g
                    key={pt.id}
                    className="cursor-pointer"
                    onMouseEnter={() => setHighlightedId(pt.id)}
                    onMouseLeave={() => setHighlightedId(null)}
                    onClick={() =>
                      setHighlightedId((prev) => (prev === pt.id ? null : pt.id))
                    }
                  >
                    <circle
                      cx={pt.coords.cx}
                      cy={pt.coords.cy}
                      r={isHighlighted ? '6.2' : '4.8'}
                      fill={isHighlighted ? '#06c4ae' : '#64748b'}
                      stroke={isDark ? '#0f172a' : '#ffffff'}
                      strokeWidth="1.2"
                    />
                    {plottedPoints.length >= 2 && (
                      <text
                        x={pt.coords.cx}
                        y={pt.coords.cy + 1.8}
                        textAnchor="middle"
                        fill="#ffffff"
                        fontSize="4.6"
                        fontWeight="700"
                      >
                        {pt.step}
                      </text>
                    )}
                  </g>
                );
              })}

            {/* Punto de la medición actual */}
            {plottedPoints
              .filter((p) => p.isCurrent)
              .map((pt) => {
                const isHighlighted = highlightedId === pt.id;
                return (
                  <g
                    key={pt.id}
                    filter={`url(#${glowFilterId})`}
                    className="cursor-pointer"
                    onMouseEnter={() => setHighlightedId(pt.id)}
                    onMouseLeave={() => setHighlightedId(null)}
                  >
                    <circle
                      cx={pt.coords.cx}
                      cy={pt.coords.cy}
                      r="8"
                      fill="#06c4ae"
                      fillOpacity="0.28"
                      className="animate-ping"
                    />
                    <circle
                      cx={pt.coords.cx}
                      cy={pt.coords.cy}
                      r={isHighlighted ? '6.8' : '5.8'}
                      fill="#14b8a6"
                      stroke="#ffffff"
                      strokeWidth="1.6"
                    />
                    {plottedPoints.length >= 2 && (
                      <text
                        x={pt.coords.cx}
                        y={pt.coords.cy + 1.9}
                        textAnchor="middle"
                        fill="#020617"
                        fontSize="5"
                        fontWeight="800"
                      >
                        {pt.step}
                      </text>
                    )}
                  </g>
                );
              })}
          </svg>

          {/* Badge flotante de coordenadas */}
          {(activeCurrent || showHelp) && (
            <div className="absolute bottom-2 left-2 right-2 flex justify-between items-center gap-1.5 text-[11px] bg-white/90 dark:bg-slate-900/85 backdrop-blur-md px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-800">
              {activeCurrent ? (
                <>
                  <span className="font-mono text-slate-500 dark:text-slate-400">
                    X:{' '}
                    <span className="text-slate-900 dark:text-white font-semibold">
                      {activeCurrent.x}
                    </span>
                  </span>
                  <span className="font-mono text-slate-500 dark:text-slate-400">
                    Y:{' '}
                    <span className="text-slate-900 dark:text-white font-semibold">
                      {activeCurrent.y}
                    </span>
                  </span>
                  <div className="flex items-center gap-1 min-w-0 font-mono">
                    <span className="text-brand-500 dark:text-brand-400 font-semibold truncate">
                      {activeCurrent.category}
                    </span>
                    {showHelp && (
                      <IndicatorHelpButton
                        ariaLabel="Ayuda sobre ejes X, Y y lectura de la somatocarta"
                        onClick={() => setIsHelpOpen(true)}
                      />
                    )}
                  </div>
                </>
              ) : (
                <>
                  <span className="text-slate-500 dark:text-slate-400">
                    Coordenadas X / Y no disponibles (—)
                  </span>
                  {showHelp && (
                    <IndicatorHelpButton
                      ariaLabel="Ayuda sobre mediciones requeridas para la somatocarta"
                      onClick={() => setIsHelpOpen(true)}
                    />
                  )}
                </>
              )}
            </div>
          )}
        </div>

        {activeCurrent && (
          <div className="mt-3 flex flex-wrap items-center justify-center gap-3 text-xs">
            <div className="flex items-center gap-1.5">
              <div className="w-2.5 h-2.5 rounded-full bg-rose-500" />
              <span className="text-slate-500 dark:text-slate-400">Endo:</span>
              <span className="font-bold text-slate-900 dark:text-white">
                {activeCurrent.endo}
              </span>
            </div>
            <div className="flex items-center gap-1.5">
              <div className="w-2.5 h-2.5 rounded-full bg-sky-400" />
              <span className="text-slate-500 dark:text-slate-400">Meso:</span>
              <span className="font-bold text-slate-900 dark:text-white">
                {activeCurrent.meso}
              </span>
            </div>
            <div className="flex items-center gap-1.5">
              <div className="w-2.5 h-2.5 rounded-full bg-purple-400" />
              <span className="text-slate-500 dark:text-slate-400">Ecto:</span>
              <span className="font-bold text-slate-900 dark:text-white">
                {activeCurrent.ecto}
              </span>
            </div>
          </div>
        )}
      </div>

      {/* Leyenda / tabla cronológica de trayectoria (lateral en desktop, inferior en móvil) */}
      {showTrajectoryLegend && trajectory && (
        <div className="w-full rounded-xl bg-slate-50/90 dark:bg-slate-900/70 border border-slate-200 dark:border-slate-800 p-3 space-y-2">
          <div className="flex items-center justify-between gap-2">
            <span className="text-[10px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
              Trayectoria cronológica ({trajectory.length})
            </span>
            <span className="text-[10px] text-slate-400 dark:text-slate-500">
              Endo · Meso · Ecto
            </span>
          </div>

          <div className="space-y-1.5 max-h-56 overflow-y-auto pr-0.5">
            {trajectory.map((pt) => {
              const isHighlighted = highlightedId === pt.id;
              return (
                <button
                  key={pt.id}
                  type="button"
                  onMouseEnter={() => setHighlightedId(pt.id)}
                  onMouseLeave={() => setHighlightedId(null)}
                  onClick={() =>
                    setHighlightedId((prev) => (prev === pt.id ? null : pt.id))
                  }
                  className={`w-full text-left px-2.5 py-1.5 rounded-lg border transition-colors flex items-center justify-between gap-2 text-[11px] ${
                    pt.isCurrent
                      ? 'bg-brand-500/10 border-brand-500/35 text-slate-900 dark:text-white'
                      : isHighlighted
                      ? 'bg-slate-200/70 dark:bg-slate-800 border-slate-300 dark:border-slate-700 text-slate-900 dark:text-white'
                      : 'bg-white/80 dark:bg-slate-950/60 border-slate-200/80 dark:border-slate-800/80 text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800/70'
                  }`}
                >
                  <div className="flex items-center gap-2 min-w-0">
                    <span
                      className={`inline-flex items-center justify-center w-5 h-5 rounded-full text-[10px] font-bold shrink-0 ${
                        pt.isCurrent
                          ? 'bg-brand-500 text-slate-950'
                          : 'bg-slate-500 text-white'
                      }`}
                    >
                      {pt.step}
                    </span>
                    <div className="min-w-0">
                      <div className="flex items-center gap-1.5">
                        <span className="font-mono font-semibold truncate">
                          {pt.dateLabel}
                        </span>
                        {pt.isCurrent && (
                          <span className="text-[9px] font-bold uppercase px-1.5 py-0.5 rounded bg-brand-500/20 text-brand-700 dark:text-brand-300 shrink-0">
                            Actual
                          </span>
                        )}
                      </div>
                      <span className="text-[10px] text-slate-500 dark:text-slate-400 block truncate">
                        {pt.somatotype.category}
                      </span>
                    </div>
                  </div>
                  <div className="text-right font-mono shrink-0">
                    <span className="text-[11px] font-semibold text-slate-800 dark:text-slate-200 block">
                      {pt.somatotype.endo}-{pt.somatotype.meso}-{pt.somatotype.ecto}
                    </span>
                    <span className="text-[9px] text-slate-400 dark:text-slate-500 block">
                      ({pt.somatotype.x}, {pt.somatotype.y})
                    </span>
                  </div>
                </button>
              );
            })}
          </div>
        </div>
      )}

      {showHelp && (
        <IndicatorHelpSheet
          helpKey={isHelpOpen ? 'somatochart' : null}
          isMissing={!activeCurrent}
          contextNote={formatSomatotypeCategoryNote(activeCurrent?.category)}
          onClose={() => setIsHelpOpen(false)}
        />
      )}
    </div>
  );
};
