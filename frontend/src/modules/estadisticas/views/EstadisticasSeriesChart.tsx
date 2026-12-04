import { BarChart2, CalendarDays, ImageDown, Loader2, TrendingUp } from 'lucide-react'
import { useMemo, useState } from 'react'
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts'
import { useSlidingIndicator } from '../../core/hooks/useSlidingIndicator'
import { useThemeController } from '../../core/hooks/useThemeController'
import { useEstadisticasController } from '../hooks/useEstadisticasController'
import {
  agruparSeriesPorSemana,
  formatCompactEs,
  formatFechaCompleta,
  formatFechaCorta,
  formatMetricaValue,
  formatNumberEs,
  formatPeriodoLabel,
  getAdaptiveSeriesConfig,
  getMetricaConfig,
  type MetricaEstadistica,
  type SerieTemporalModo,
} from '../models/estadisticas.model'
import {
  downloadCanvasAsPng,
  renderSeriesBarCanvas,
} from '../utils/chartImageExport'
import {
  buildSeriesCaption,
  describePeriodoHumano,
} from '../utils/estadisticasResumenTexto'
import { getChartThemeColors } from './chartTheme'

interface SeriesChartPoint {
  label: string
  fullLabel: string
  totalRegistros: number
  ml: number
  m2: number
  m3: number
  kg: number
}

interface CustomTooltipProps {
  active?: boolean
  payload?: ReadonlyArray<{ payload: SeriesChartPoint }>
  metricaActiva: MetricaEstadistica
}

function SeriesTooltip({ active, payload, metricaActiva }: CustomTooltipProps) {
  if (!active || !payload || payload.length === 0) return null
  const point = payload[0].payload

  const rows: { key: MetricaEstadistica; label: string; value: string }[] = [
    { key: 'kg', label: 'Basura', value: `${formatNumberEs(point.kg, 1)} kg` },
    { key: 'm3', label: 'Volumen', value: `${formatNumberEs(point.m3, 1)} m³` },
    { key: 'ml', label: 'Barrido', value: `${formatNumberEs(point.ml, 0)} ml` },
    { key: 'm2', label: 'Área', value: `${formatNumberEs(point.m2, 0)} m²` },
    {
      key: 'totalRegistros',
      label: 'Trabajos',
      value: `${formatNumberEs(point.totalRegistros, 0)}`,
    },
  ]

  return (
    <div className="rounded-xl border border-gris-300 dark:border-dark-border bg-blanco/95 dark:bg-dark-surface/95 backdrop-blur-xs shadow-lg px-3 py-2 sm:px-3.5 sm:py-2.5 text-xs min-w-[165px] max-w-[calc(100vw-2rem)]">
      <p className="font-bold text-gris-900 dark:text-dark-text border-b border-gris-300/80 dark:border-dark-border pb-1.5 mb-1.5">
        {point.fullLabel}
      </p>
      <div className="space-y-1">
        {rows.map((row) => {
          const isHighlight = row.key === metricaActiva
          return (
            <div
              key={row.key}
              className={`flex items-center justify-between gap-3 sm:gap-4 ${
                isHighlight
                  ? 'font-bold text-guindo-900 dark:text-dorado-300'
                  : 'text-gris-700 dark:text-dark-muted'
              }`}
            >
              <span>{row.label}</span>
              <span className="tabular-nums">{row.value}</span>
            </div>
          )
        })}
      </div>
    </div>
  )
}

export function EstadisticasSeriesChart() {
  const { isDark } = useThemeController()
  const { state, setModoSerie } = useEstadisticasController()
  // Mostrar gráfica de barras por defecto; área queda como opción secundaria
  const [chartStyle, setChartStyle] = useState<'bar' | 'area'>('bar')
  const [isExportingPng, setIsExportingPng] = useState(false)

  const colors = getChartThemeColors(isDark)
  const metricaConfig = getMetricaConfig(state.metricaActiva)

  const adaptiveConfig = useMemo(
    () => getAdaptiveSeriesConfig(state.filtros, state.estadisticas),
    [state.filtros, state.estadisticas],
  )

  const activeModo = adaptiveConfig.availableModos.includes(state.modoSerie)
    ? state.modoSerie
    : adaptiveConfig.recommendedModo

  const modosDepsKey = adaptiveConfig.availableModos.join('|')
  const {
    containerRef: modoGroupRef,
    registerItem: registerModoBtn,
    metrics: modoIndicator,
  } = useSlidingIndicator<SerieTemporalModo>(
    adaptiveConfig.availableModos.length > 1 ? activeModo : null,
    modosDepsKey,
  )

  const chartData = useMemo<SeriesChartPoint[]>(() => {
    if (!state.estadisticas) return []

    if (activeModo === 'mes') {
      return state.estadisticas.seriesPorMes.map((item) => ({
        label: formatPeriodoLabel(item.periodo),
        fullLabel: `${formatPeriodoLabel(item.periodo)} (${item.periodo})`,
        totalRegistros: item.totalRegistros,
        ml: item.ml,
        m2: item.m2,
        m3: item.m3,
        kg: item.kg,
      }))
    }

    if (activeModo === 'semana') {
      return agruparSeriesPorSemana(state.estadisticas.seriesPorFecha).map(
        (item) => ({
          label: item.label,
          fullLabel: item.fullLabel,
          totalRegistros: item.totalRegistros,
          ml: item.ml,
          m2: item.m2,
          m3: item.m3,
          kg: item.kg,
        }),
      )
    }

    return state.estadisticas.seriesPorFecha.map((item) => ({
      label: formatFechaCorta(item.fecha),
      fullLabel: formatFechaCompleta(item.fecha),
      totalRegistros: item.totalRegistros,
      ml: item.ml,
      m2: item.m2,
      m3: item.m3,
      kg: item.kg,
    }))
  }, [state.estadisticas, activeModo])

  const summaryStats = useMemo(() => {
    if (chartData.length === 0) return null
    let peak = chartData[0]
    let sum = 0
    for (const point of chartData) {
      const val = point[state.metricaActiva]
      sum += val
      if (val > peak[state.metricaActiva]) {
        peak = point
      }
    }
    return {
      peakLabel: peak.label,
      peakValue: peak[state.metricaActiva],
      average: sum / chartData.length,
      count: chartData.length,
    }
  }, [chartData, state.metricaActiva])

  const periodoLabel = describePeriodoHumano(state.filtros)
  const unitWord =
    activeModo === 'mes'
      ? 'meses'
      : activeModo === 'semana'
        ? 'semanas'
        : 'jornadas'

  const seriesCaption = useMemo(
    () =>
      buildSeriesCaption(
        state.metricaActiva,
        periodoLabel,
        chartData.map((p) => ({ label: p.label, value: p[state.metricaActiva] })),
        unitWord,
      ),
    [state.metricaActiva, periodoLabel, chartData, unitWord],
  )

  const handleDownloadPng = async () => {
    if (chartData.length === 0) return
    setIsExportingPng(true)
    try {
      const canvas = await renderSeriesBarCanvas(
        chartData.map((p) => ({ label: p.label, value: p[state.metricaActiva] })),
        {
          title: `Evolución por ${activeModo === 'mes' ? 'mes' : activeModo === 'semana' ? 'semana' : 'día'} · ${metricaConfig.label}`,
          subtitle: `Periodo: ${periodoLabel}`,
          description: seriesCaption,
        },
        metricaConfig.unit,
        chartStyle,
      )
      await downloadCanvasAsPng(
        canvas,
        `grafica_evolucion_${state.metricaActiva}.png`,
      )
    } finally {
      setIsExportingPng(false)
    }
  }

  return (
    <section className="bg-blanco dark:bg-dark-surface rounded-2xl border border-gris-300 dark:border-dark-border shadow-sm p-4 sm:p-5 space-y-4 transition-colors duration-200">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex items-start gap-2.5">
          <div className="h-9 w-9 rounded-xl bg-guindo-100 dark:bg-guindo-900/50 text-guindo-900 dark:text-dorado-300 border border-guindo-900/15 dark:border-guindo-700/50 flex items-center justify-center shrink-0">
            <TrendingUp className="h-4.5 w-4.5" />
          </div>
          <div className="min-w-0">
            <h2 className="text-sm sm:text-base font-bold text-gris-900 dark:text-dark-text">
              Evolución temporal · {metricaConfig.label}
            </h2>
            <p className="text-xs text-gris-500 dark:text-dark-muted">
              Comportamiento acumulado en{' '}
              <strong className="text-gris-700 dark:text-dark-text">
                {metricaConfig.shortLabel.toLowerCase()}
              </strong>{' '}
              agrupado{' '}
              {activeModo === 'mes'
                ? 'mensualmente'
                : activeModo === 'semana'
                  ? 'por semana (Lun–Dom)'
                  : 'por día operativo'}
              .
            </p>
          </div>
        </div>

        <div className="flex items-center justify-between sm:justify-end gap-2 flex-wrap">
          {adaptiveConfig.availableModos.length > 1 ? (
            <div
              ref={modoGroupRef}
              role="group"
              aria-label="Agrupación temporal"
              className="relative inline-flex rounded-lg bg-gris-100 dark:bg-dark-elevated p-0.5 border border-gris-300 dark:border-dark-border"
            >
              {modoIndicator.visible && (
                <span
                  aria-hidden="true"
                  className={`pointer-events-none absolute top-0 left-0 rounded-md bg-guindo-900 dark:bg-guindo-700 shadow-xs ${
                    modoIndicator.animated
                      ? 'transition-[transform,width] duration-300 ease-[cubic-bezier(0.22,1,0.36,1)]'
                      : ''
                  }`}
                  style={{
                    width: `${modoIndicator.width}px`,
                    height: `${modoIndicator.height}px`,
                    transform: `translate3d(${modoIndicator.left}px, ${modoIndicator.top}px, 0)`,
                  }}
                />
              )}
              {adaptiveConfig.availableModos.includes('mes') && (
                <button
                  ref={registerModoBtn('mes')}
                  type="button"
                  onClick={() => setModoSerie('mes')}
                  className={`relative z-10 inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-semibold transition-colors duration-200 cursor-pointer ${
                    activeModo === 'mes'
                      ? 'text-blanco'
                      : 'text-gris-700 dark:text-dark-muted hover:text-gris-900 dark:hover:text-dark-text'
                  }`}
                >
                  <CalendarDays className="h-3.5 w-3.5" />
                  <span>Por mes</span>
                </button>
              )}
              {adaptiveConfig.availableModos.includes('semana') && (
                <button
                  ref={registerModoBtn('semana')}
                  type="button"
                  onClick={() => setModoSerie('semana')}
                  className={`relative z-10 inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-semibold transition-colors duration-200 cursor-pointer ${
                    activeModo === 'semana'
                      ? 'text-blanco'
                      : 'text-gris-700 dark:text-dark-muted hover:text-gris-900 dark:hover:text-dark-text'
                  }`}
                >
                  <span>Por semana</span>
                </button>
              )}
              {adaptiveConfig.availableModos.includes('fecha') && (
                <button
                  ref={registerModoBtn('fecha')}
                  type="button"
                  onClick={() => setModoSerie('fecha')}
                  className={`relative z-10 inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-semibold transition-colors duration-200 cursor-pointer ${
                    activeModo === 'fecha'
                      ? 'text-blanco'
                      : 'text-gris-700 dark:text-dark-muted hover:text-gris-900 dark:hover:text-dark-text'
                  }`}
                >
                  <span>Por día</span>
                </button>
              )}
            </div>
          ) : (
            <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold bg-gris-100 dark:bg-dark-elevated text-gris-700 dark:text-dark-muted border border-gris-300 dark:border-dark-border">
              <CalendarDays className="h-3.5 w-3.5 text-dorado-700 dark:text-dorado-300" />
              <span>
                {activeModo === 'mes'
                  ? 'Vista mensual'
                  : activeModo === 'semana'
                    ? 'Vista semanal'
                    : 'Vista diaria'}
              </span>
            </span>
          )}

          <div
            role="group"
            aria-label="Tipo de visualización"
            className="inline-flex rounded-lg bg-gris-100 dark:bg-dark-elevated p-0.5 border border-gris-300 dark:border-dark-border"
          >
            <button
              type="button"
              onClick={() => setChartStyle('bar')}
              aria-label="Gráfica de barras"
              className={`inline-flex items-center gap-1 px-2.5 py-1.5 rounded-md text-xs font-semibold transition-colors cursor-pointer ${
                chartStyle === 'bar'
                  ? 'bg-blanco dark:bg-dark-surface text-guindo-900 dark:text-dorado-300 shadow-xs border border-gris-300/80 dark:border-transparent'
                  : 'text-gris-600 dark:text-dark-muted hover:text-gris-900 dark:hover:text-dark-text'
              }`}
            >
              <BarChart2 className="h-3.5 w-3.5" />
              <span>Barras</span>
            </button>
            <button
              type="button"
              onClick={() => setChartStyle('area')}
              aria-label="Gráfica de área"
              className={`px-2.5 py-1.5 rounded-md text-xs font-semibold transition-colors cursor-pointer ${
                chartStyle === 'area'
                  ? 'bg-blanco dark:bg-dark-surface text-guindo-900 dark:text-dorado-300 shadow-xs border border-gris-300/80 dark:border-transparent'
                  : 'text-gris-600 dark:text-dark-muted hover:text-gris-900 dark:hover:text-dark-text'
              }`}
            >
              Área
            </button>
          </div>

          <button
            type="button"
            disabled={isExportingPng || chartData.length === 0}
            onClick={() => void handleDownloadPng()}
            title="Descargar gráfica como imagen PNG con explicación lista para compartir"
            className="no-print inline-flex items-center gap-1.5 rounded-lg border border-gris-300 dark:border-dark-border bg-blanco dark:bg-dark-elevated hover:border-dorado-500 text-gris-700 dark:text-dark-text hover:text-guindo-900 dark:hover:text-dorado-300 px-2.5 py-1.5 text-xs font-semibold transition-colors disabled:opacity-50 cursor-pointer"
          >
            {isExportingPng ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
            ) : (
              <ImageDown className="h-3.5 w-3.5" />
            )}
            <span className="hidden sm:inline">Imagen</span>
          </button>
        </div>
      </div>

      {chartData.length === 0 ? (
        <div className="h-[240px] sm:h-[300px] flex flex-col items-center justify-center rounded-xl border border-dashed border-gris-300 dark:border-dark-border text-center px-4">
          <p className="text-sm font-semibold text-gris-700 dark:text-dark-text">
            Sin series temporales para el filtro seleccionado
          </p>
          <p className="text-xs text-gris-500 dark:text-dark-muted mt-1">
            Ajusta el rango de fechas, mes o categorías para visualizar el comportamiento.
          </p>
        </div>
      ) : (
        <div className="h-[245px] sm:h-[310px] w-full">
          <ResponsiveContainer width="100%" height="100%">
            {chartStyle === 'area' ? (
              <AreaChart
                data={chartData}
                margin={{ top: 10, right: 8, left: -8, bottom: 4 }}
              >
                <defs>
                  <linearGradient
                    id="estadisticasAreaFill"
                    x1="0"
                    y1="0"
                    x2="0"
                    y2="1"
                  >
                    <stop
                      offset="5%"
                      stopColor={colors.primary}
                      stopOpacity={isDark ? 0.45 : 0.32}
                    />
                    <stop
                      offset="95%"
                      stopColor={colors.primary}
                      stopOpacity={0.02}
                    />
                  </linearGradient>
                </defs>
                <CartesianGrid
                  strokeDasharray="3 3"
                  stroke={colors.grid}
                  vertical={false}
                />
                <XAxis
                  dataKey="label"
                  tick={{ fill: colors.axisText, fontSize: 10 }}
                  tickLine={false}
                  axisLine={{ stroke: colors.grid }}
                  minTickGap={20}
                />
                <YAxis
                  tick={{ fill: colors.axisText, fontSize: 10 }}
                  tickLine={false}
                  axisLine={false}
                  width={48}
                  tickFormatter={(val: number) => formatCompactEs(val)}
                />
                <Tooltip
                  content={
                    <SeriesTooltip metricaActiva={state.metricaActiva} />
                  }
                />
                <Area
                  type="monotone"
                  dataKey={state.metricaActiva}
                  stroke={colors.primary}
                  strokeWidth={2.5}
                  fillOpacity={1}
                  fill="url(#estadisticasAreaFill)"
                  activeDot={{
                    r: 5,
                    fill: colors.secondary,
                    stroke: colors.primary,
                    strokeWidth: 2,
                  }}
                />
              </AreaChart>
            ) : (
              <BarChart
                data={chartData}
                margin={{ top: 10, right: 8, left: -8, bottom: 4 }}
              >
                <CartesianGrid
                  strokeDasharray="3 3"
                  stroke={colors.grid}
                  vertical={false}
                />
                <XAxis
                  dataKey="label"
                  tick={{ fill: colors.axisText, fontSize: 10 }}
                  tickLine={false}
                  axisLine={{ stroke: colors.grid }}
                  minTickGap={20}
                />
                <YAxis
                  tick={{ fill: colors.axisText, fontSize: 10 }}
                  tickLine={false}
                  axisLine={false}
                  width={48}
                  tickFormatter={(val: number) => formatCompactEs(val)}
                />
                <Tooltip
                  cursor={{ fill: colors.cursorFill }}
                  content={
                    <SeriesTooltip metricaActiva={state.metricaActiva} />
                  }
                />
                <Bar
                  dataKey={state.metricaActiva}
                  fill={colors.primary}
                  radius={[6, 6, 0, 0]}
                  maxBarSize={36}
                />
              </BarChart>
            )}
          </ResponsiveContainer>
        </div>
      )}

      {summaryStats && (
        <div className="pt-3 border-t border-gris-300/80 dark:border-dark-border space-y-2 text-xs">
          <p className="text-[11px] text-gris-600 dark:text-dark-muted leading-relaxed">
            {seriesCaption}
          </p>
          <div className="flex flex-col sm:flex-row sm:flex-wrap sm:items-center justify-between gap-2 sm:gap-3">
          <div className="flex flex-wrap items-center gap-x-4 gap-y-1">
            <span className="text-gris-500 dark:text-dark-muted">
              Punto máximo:{' '}
              <strong className="text-gris-900 dark:text-dark-text tabular-nums">
                {summaryStats.peakLabel} (
                {formatMetricaValue(summaryStats.peakValue, state.metricaActiva)}
                )
              </strong>
            </span>
            <span className="text-gris-500 dark:text-dark-muted">
              Promedio por{' '}
              {activeModo === 'mes'
                ? 'mes'
                : activeModo === 'semana'
                  ? 'semana'
                  : 'día'}
              :{' '}
              <strong className="text-gris-900 dark:text-dark-text tabular-nums">
                {formatMetricaValue(summaryStats.average, state.metricaActiva)}
              </strong>
            </span>
          </div>
          <span className="text-[11px] font-medium text-dorado-700 dark:text-dorado-300 tabular-nums">
            {summaryStats.count}{' '}
            {activeModo === 'mes'
              ? summaryStats.count === 1
                ? 'mes analizado'
                : 'meses analizados'
              : activeModo === 'semana'
                ? summaryStats.count === 1
                  ? 'semana analizada'
                  : 'semanas analizadas'
                : summaryStats.count === 1
                  ? 'jornada registrada'
                  : 'jornadas registradas'}
          </span>
          </div>
        </div>
      )}
    </section>
  )
}
