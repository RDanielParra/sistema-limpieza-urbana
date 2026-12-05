import {
  AlertCircle,
  ArrowLeftRight,
  CalendarDays,
  CalendarRange,
  FileSpreadsheet,
  GitCompareArrows,
  ImageDown,
  Layers,
  Loader2,
  Minus,
  Tag,
  TrendingDown,
  TrendingUp,
} from 'lucide-react'
import { useMemo, useState } from 'react'
import {
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts'
import { useSlidingIndicator } from '../../core/hooks/useSlidingIndicator'
import { useThemeController } from '../../core/hooks/useThemeController'
import { useEstadisticasComparativa } from '../hooks/useEstadisticasComparativa'
import { useEstadisticasController } from '../hooks/useEstadisticasController'
import {
  ACCIONES_CATALOGO,
  calculatePercentDelta,
  formatCompactEs,
  formatMesNombre,
  formatMetricaValue,
  formatNumberEs,
  getMetricaConfig,
  MESES_CATALOGO,
  METRICAS_CONFIG,
  parseIsoDate,
  type EstadisticasResponse,
  type MetricaEstadistica,
  type TipoComparativa,
} from '../models/estadisticas.model'
import { estadisticasService } from '../services/estadisticas.service'
import {
  downloadCanvasAsPng,
  renderComparativaCanvas,
} from '../utils/chartImageExport'
import { getChartThemeColors } from './chartTheme'
import { EstadisticasDatePicker } from './EstadisticasDatePicker'

const DIAS_SEMANA_CORTOS = ['Lun', 'Mar', 'Mié', 'Jue', 'Vie', 'Sáb', 'Dom'] as const

interface CompareChartRow {
  label: string
  periodoA: number
  periodoB: number
}

interface CompareTooltipProps {
  active?: boolean
  payload?: ReadonlyArray<{ payload: CompareChartRow }>
  labelA: string
  labelB: string
  metrica: MetricaEstadistica
  colorA: string
  colorB: string
}

function CompareTooltip({
  active,
  payload,
  labelA,
  labelB,
  metrica,
  colorA,
  colorB,
}: CompareTooltipProps) {
  if (!active || !payload || payload.length === 0) return null
  const row = payload[0].payload
  const delta = calculatePercentDelta(row.periodoA, row.periodoB)

  return (
    <div className="rounded-xl border border-gris-300 dark:border-dark-border bg-blanco/95 dark:bg-dark-surface/95 backdrop-blur-xs shadow-lg px-3 py-2 sm:px-3.5 sm:py-2.5 text-xs min-w-[180px] max-w-[calc(100vw-2rem)]">
      <p className="font-bold text-gris-900 dark:text-dark-text border-b border-gris-300/80 dark:border-dark-border pb-1.5 mb-1.5">
        {row.label}
      </p>
      <div className="space-y-1">
        <div className="flex items-center justify-between gap-4">
          <span className="inline-flex items-center gap-1.5 text-gris-700 dark:text-dark-text font-semibold">
            <span
              className="h-2.5 w-2.5 rounded-full shrink-0"
              style={{ backgroundColor: colorA }}
            />
            <span className="truncate max-w-[120px]">{labelA}</span>
          </span>
          <span className="font-bold tabular-nums text-gris-900 dark:text-dark-text">
            {formatMetricaValue(row.periodoA, metrica)}
          </span>
        </div>

        <div className="flex items-center justify-between gap-4">
          <span className="inline-flex items-center gap-1.5 text-gris-600 dark:text-dark-muted font-medium">
            <span
              className="h-2.5 w-2.5 rounded-full shrink-0"
              style={{ backgroundColor: colorB }}
            />
            <span className="truncate max-w-[120px]">{labelB}</span>
          </span>
          <span className="font-semibold tabular-nums text-gris-700 dark:text-dark-muted">
            {formatMetricaValue(row.periodoB, metrica)}
          </span>
        </div>

        <div className="pt-1 mt-1 border-t border-gris-200/70 dark:border-dark-border flex items-center justify-between text-[11px]">
          <span className="text-gris-500 dark:text-dark-muted">Diferencia</span>
          <span className="font-bold tabular-nums text-guindo-900 dark:text-dorado-300">
            {row.periodoA - row.periodoB > 0 ? '+' : ''}
            {formatMetricaValue(row.periodoA - row.periodoB, metrica)}
            {delta !== null ? ` (${delta > 0 ? '+' : ''}${formatNumberEs(delta, 1)}%)` : ''}
          </span>
        </div>
      </div>
    </div>
  )
}

function buildSubPeriodComparison(
  tipo: TipoComparativa,
  resA: EstadisticasResponse | null,
  resB: EstadisticasResponse | null,
  metrica: MetricaEstadistica,
): CompareChartRow[] {
  if (!resA || !resB) return []

  if (tipo === 'anio') {
    const mapA = new Map<number, number>()
    const mapB = new Map<number, number>()
    for (const item of resA.seriesPorMes) {
      mapA.set(item.mes, item[metrica])
    }
    for (const item of resB.seriesPorMes) {
      mapB.set(item.mes, item[metrica])
    }
    return MESES_CATALOGO.map((m) => ({
      label: m.short,
      periodoA: mapA.get(m.value) ?? 0,
      periodoB: mapB.get(m.value) ?? 0,
    })).filter((row) => row.periodoA > 0 || row.periodoB > 0)
  }

  if (tipo === 'mes') {
    const bucketA = [0, 0, 0, 0, 0]
    const bucketB = [0, 0, 0, 0, 0]

    for (const item of resA.seriesPorFecha) {
      const day = Number(item.fecha.split('-')[2] ?? 1)
      const idx = Math.min(4, Math.floor((day - 1) / 7))
      bucketA[idx] = Math.round((bucketA[idx] + item[metrica]) * 100) / 100
    }
    for (const item of resB.seriesPorFecha) {
      const day = Number(item.fecha.split('-')[2] ?? 1)
      const idx = Math.min(4, Math.floor((day - 1) / 7))
      bucketB[idx] = Math.round((bucketB[idx] + item[metrica]) * 100) / 100
    }

    return [
      { label: 'Sem 1 (1–7)', periodoA: bucketA[0], periodoB: bucketB[0] },
      { label: 'Sem 2 (8–14)', periodoA: bucketA[1], periodoB: bucketB[1] },
      { label: 'Sem 3 (15–21)', periodoA: bucketA[2], periodoB: bucketB[2] },
      { label: 'Sem 4 (22–28)', periodoA: bucketA[3], periodoB: bucketB[3] },
      { label: 'Sem 5 (29–31)', periodoA: bucketA[4], periodoB: bucketB[4] },
    ].filter((row, idx) => idx < 4 || row.periodoA > 0 || row.periodoB > 0)
  }

  // Semanas: Lun..Dom
  const daysA = [0, 0, 0, 0, 0, 0, 0]
  const daysB = [0, 0, 0, 0, 0, 0, 0]

  for (const item of resA.seriesPorFecha) {
    const d = parseIsoDate(item.fecha)
    if (!d) continue
    const idx = d.getDay() === 0 ? 6 : d.getDay() - 1
    daysA[idx] = Math.round((daysA[idx] + item[metrica]) * 100) / 100
  }
  for (const item of resB.seriesPorFecha) {
    const d = parseIsoDate(item.fecha)
    if (!d) continue
    const idx = d.getDay() === 0 ? 6 : d.getDay() - 1
    daysB[idx] = Math.round((daysB[idx] + item[metrica]) * 100) / 100
  }

  return DIAS_SEMANA_CORTOS.map((label, idx) => ({
    label,
    periodoA: daysA[idx],
    periodoB: daysB[idx],
  }))
}

export function EstadisticasComparativaPanel() {
  const { isDark } = useThemeController()
  const { state, disponibilidad, setMetricaActiva, toggleCategoryFilter } =
    useEstadisticasController()
  const colors = getChartThemeColors(isDark)

  const {
    config,
    periodoA,
    periodoB,
    resultadoA,
    resultadoB,
    isLoading,
    error,
    hasAvailableData,
    setTipo,
    updateConfig,
    swapPeriods,
  } = useEstadisticasComparativa(state.filtros.categoriaIds, disponibilidad)

  const {
    containerRef: tipoTabsRef,
    registerItem: registerTipoTab,
    metrics: tipoIndicator,
  } = useSlidingIndicator<TipoComparativa>(config.tipo)

  const metricaConfig = getMetricaConfig(state.metricaActiva)
  const colorA = colors.primary
  const colorB = colors.secondary

  const subPeriodRows = useMemo(
    () =>
      buildSubPeriodComparison(
        config.tipo,
        resultadoA,
        resultadoB,
        state.metricaActiva,
      ),
    [config.tipo, resultadoA, resultadoB, state.metricaActiva],
  )

  const categoriaCompareRows = useMemo<CompareChartRow[]>(() => {
    if (!resultadoA || !resultadoB) return []
    const names = state.categorias.map((c) => c.nombre)
    const fallbackNames =
      names.length > 0 ? names : ['Recorrido Diario', 'CIGA', 'OFICIO', 'Otros']

    const mapA = new Map(
      resultadoA.porCategoria.map((c) => [c.categoria, c[state.metricaActiva]]),
    )
    const mapB = new Map(
      resultadoB.porCategoria.map((c) => [c.categoria, c[state.metricaActiva]]),
    )

    return fallbackNames
      .map((name) => ({
        label: name,
        periodoA: mapA.get(name) ?? 0,
        periodoB: mapB.get(name) ?? 0,
      }))
      .filter((row) => row.periodoA > 0 || row.periodoB > 0)
  }, [resultadoA, resultadoB, state.categorias, state.metricaActiva])

  const accionCompareRows = useMemo(() => {
    if (!resultadoA || !resultadoB) return []
    const mapA = new Map(
      resultadoA.porActividad.map((a) => [a.clave, a.totalRegistros]),
    )
    const mapB = new Map(
      resultadoB.porActividad.map((a) => [a.clave, a.totalRegistros]),
    )

    return ACCIONES_CATALOGO.map((accion) => {
      const valA = mapA.get(accion.clave) ?? 0
      const valB = mapB.get(accion.clave) ?? 0
      return {
        ...accion,
        valA,
        valB,
        delta: calculatePercentDelta(valA, valB),
      }
    }).filter((item) => item.valA > 0 || item.valB > 0)
  }, [resultadoA, resultadoB])

  const subPeriodTitle =
    config.tipo === 'anio'
      ? 'Comparativa mes por mes'
      : config.tipo === 'mes'
        ? 'Comparativa por semana del mes'
        : 'Comparativa día por día (Lun – Dom)'

  const selectedCatIds = state.filtros.categoriaIds ?? []
  const [isExportingExcel, setIsExportingExcel] = useState(false)
  const [isExportingPng, setIsExportingPng] = useState(false)
  const [exportError, setExportError] = useState<string | null>(null)

  const handleExportComparativaPng = async () => {
    if (!periodoA || !periodoB || !resultadoA || !resultadoB) return
    setExportError(null)
    setIsExportingPng(true)
    try {
      const valA = resultadoA.totales[state.metricaActiva]
      const valB = resultadoB.totales[state.metricaActiva]
      const diff = valA - valB
      const pct = valB > 0 ? (diff / valB) * 100 : null
      const pctText =
        pct !== null
          ? ` (${diff >= 0 ? '+' : ''}${formatNumberEs(pct, 1)}%)`
          : ''

      const caption = `Comparando ${periodoA.label} (${formatMetricaValue(valA, state.metricaActiva)}) contra ${periodoB.label} (${formatMetricaValue(valB, state.metricaActiva)}): diferencia de ${diff >= 0 ? '+' : ''}${formatMetricaValue(diff, state.metricaActiva)}${pctText}.`

      const sourceRows =
        subPeriodRows.length > 0 ? subPeriodRows : categoriaCompareRows.slice(0, 8)
      const items = sourceRows.map((row) => ({
        label: row.label,
        valueA: row.periodoA,
        valueB: row.periodoB,
      }))

      const canvas = await renderComparativaCanvas(
        items,
        periodoA.label,
        periodoB.label,
        metricaConfig.unit,
        {
          title: `Comparativa · ${metricaConfig.label}`,
          subtitle: `${periodoA.label} vs ${periodoB.label}`,
          description: caption,
        },
      )
      await downloadCanvasAsPng(
        canvas,
        `comparativa_${state.metricaActiva}.png`,
      )
    } catch (err: unknown) {
      setExportError(
        err instanceof Error
          ? err.message
          : 'No se pudo generar la imagen de la comparativa.',
      )
    } finally {
      setIsExportingPng(false)
    }
  }

  const handleExportComparativaExcel = async () => {
    if (!periodoA || !periodoB) return
    setExportError(null)
    setIsExportingExcel(true)
    try {
      await estadisticasService.exportarComparativaExcel({
        tipo: config.tipo,
        metrica: state.metricaActiva,
        etiquetaA: periodoA.label,
        etiquetaB: periodoB.label,
        filtroA: periodoA.filtro,
        filtroB: periodoB.filtro,
      })
    } catch (err: unknown) {
      setExportError(
        err instanceof Error
          ? err.message
          : 'No se pudo generar el Excel de la comparativa.',
      )
    } finally {
      setIsExportingExcel(false)
    }
  }

  return (
    <div className="space-y-4 sm:space-y-5">
      <section className="bg-blanco dark:bg-dark-surface rounded-2xl border border-gris-300 dark:border-dark-border shadow-sm p-4 sm:p-5 space-y-4 transition-colors duration-200">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3 pb-3.5 border-b border-gris-300/80 dark:border-dark-border">
          <div className="flex items-center gap-2.5">
            <div className="h-9 w-9 rounded-xl bg-dorado-100 dark:bg-dorado-500/15 text-dorado-700 dark:text-dorado-300 border border-dorado-500/35 dark:border-dorado-400/25 flex items-center justify-center shrink-0">
              <GitCompareArrows className="h-4.5 w-4.5" />
            </div>
            <div className="min-w-0">
              <h2 className="text-sm font-bold text-gris-900 dark:text-dark-text">
                Comparador de periodos
              </h2>
              <p className="text-[11px] text-gris-500 dark:text-dark-muted">
                Compara dos meses, dos semanas o dos años lado a lado para detectar variaciones operativas.
              </p>
            </div>
          </div>

          <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2">
            <button
              type="button"
              disabled={
                isLoading ||
                isExportingExcel ||
                !hasAvailableData ||
                !periodoA ||
                !periodoB ||
                !resultadoA ||
                !resultadoB
              }
              onClick={() => void handleExportComparativaExcel()}
              title="Descargar libro de Excel (.xlsx) con tablas y gráficas comparativas de Periodo A vs Periodo B"
              className="no-print inline-flex items-center justify-center gap-1.5 rounded-lg border border-dorado-500/55 bg-dorado-100/55 dark:bg-dorado-500/15 hover:bg-dorado-100 dark:hover:bg-dorado-500/25 text-dorado-700 dark:text-dorado-300 px-3.5 py-2 sm:py-1.5 text-xs font-semibold transition-colors disabled:opacity-50 cursor-pointer whitespace-nowrap"
            >
              {isExportingExcel ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
              ) : (
                <FileSpreadsheet className="h-3.5 w-3.5" />
              )}
              <span>
                {isExportingExcel ? 'Generando Excel...' : 'Exportar Excel'}
              </span>
            </button>

            <button
              type="button"
              disabled={
                isLoading ||
                isExportingPng ||
                !hasAvailableData ||
                !periodoA ||
                !periodoB ||
                !resultadoA ||
                !resultadoB
              }
              onClick={() => void handleExportComparativaPng()}
              title="Descargar gráfica comparativa como imagen PNG con descripción lista para compartir"
              className="no-print inline-flex items-center justify-center gap-1.5 rounded-lg border border-gris-300 dark:border-dark-border bg-blanco dark:bg-dark-elevated hover:border-dorado-500 text-gris-800 dark:text-dark-text hover:text-guindo-900 dark:hover:text-dorado-300 px-3 py-2 sm:py-1.5 text-xs font-semibold transition-colors disabled:opacity-50 cursor-pointer whitespace-nowrap"
            >
              {isExportingPng ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
              ) : (
                <ImageDown className="h-3.5 w-3.5" />
              )}
              <span>{isExportingPng ? 'Imagen...' : 'Imagen PNG'}</span>
            </button>

            <div
              ref={tipoTabsRef}
              role="tablist"
              aria-label="Tipo de comparativa"
              className="relative flex w-full sm:inline-flex sm:w-auto rounded-xl bg-gris-100 dark:bg-dark-elevated p-1 border border-gris-300 dark:border-dark-border"
            >
            {tipoIndicator.visible && (
              <span
                aria-hidden="true"
                className={`pointer-events-none absolute top-0 left-0 rounded-lg bg-guindo-900 dark:bg-guindo-700 shadow-xs ${
                  tipoIndicator.animated
                    ? 'transition-[transform,width] duration-300 ease-[cubic-bezier(0.22,1,0.36,1)]'
                    : ''
                }`}
                style={{
                  width: `${tipoIndicator.width}px`,
                  height: `${tipoIndicator.height}px`,
                  transform: `translate3d(${tipoIndicator.left}px, ${tipoIndicator.top}px, 0)`,
                }}
              />
            )}

            {(
              [
                { id: 'mes', label: 'Meses', icon: CalendarDays },
                { id: 'semana', label: 'Semanas', icon: CalendarRange },
                { id: 'anio', label: 'Años', icon: Layers },
              ] as const
            ).map((tab) => {
              const Icon = tab.icon
              const isActive = config.tipo === tab.id
              return (
                <button
                  key={tab.id}
                  ref={registerTipoTab(tab.id)}
                  type="button"
                  role="tab"
                  aria-selected={isActive}
                  onClick={() => setTipo(tab.id)}
                  className={`relative z-10 flex-1 sm:flex-initial inline-flex items-center justify-center gap-1.5 px-3 sm:px-3.5 py-2 sm:py-1.5 rounded-lg text-xs font-semibold transition-colors duration-200 cursor-pointer whitespace-nowrap ${
                    isActive
                      ? 'text-blanco'
                      : 'text-gris-700 dark:text-dark-muted hover:text-guindo-900 dark:hover:text-dark-text'
                  }`}
                >
                  <Icon className="h-3.5 w-3.5 shrink-0" />
                  <span>{tab.label}</span>
                </button>
              )
            })}
          </div>
          </div>
        </div>

        {exportError && (
          <div
            role="alert"
            className="rounded-xl border border-guindo-700/35 dark:border-guindo-600/60 bg-guindo-50 dark:bg-guindo-950/60 px-3.5 py-2.5 text-xs font-semibold text-guindo-900 dark:text-guindo-100 flex items-center gap-2"
          >
            <AlertCircle className="h-4 w-4 shrink-0" />
            <span>{exportError}</span>
          </div>
        )}

        {!hasAvailableData && disponibilidad.isLoaded ? (
          <div className="rounded-xl border border-dashed border-gris-300 dark:border-dark-border bg-gris-100/50 dark:bg-dark-canvas/40 py-8 px-4 text-center text-xs text-gris-500 dark:text-dark-muted">
            Aún no hay periodos cargados en la base de datos para comparar.
          </div>
        ) : (
        <div className="grid grid-cols-1 lg:grid-cols-11 gap-2.5 sm:gap-3 items-center">
          {/* Periodo A */}
          <div className="lg:col-span-5 rounded-xl border-2 border-guindo-900/30 dark:border-guindo-600/60 bg-guindo-50/45 dark:bg-guindo-950/35 p-3.5 space-y-2.5">
            <div className="flex items-center justify-between gap-2">
              <span className="inline-flex items-center gap-2 text-xs font-bold text-guindo-900 dark:text-guindo-100">
                <span
                  className="h-2.5 w-2.5 rounded-full shrink-0"
                  style={{ backgroundColor: colorA }}
                />
                <span>Periodo A (Principal)</span>
              </span>
              <span className="text-[11px] font-semibold text-guindo-800 dark:text-dorado-300 truncate">
                {periodoA.label}
              </span>
            </div>

            {config.tipo === 'mes' && (
              <select
                aria-label="Mes y año del Periodo A"
                value={`${config.anioMesA}-${String(config.mesA).padStart(2, '0')}`}
                onChange={(e) => {
                  const [anioStr, mesStr] = e.target.value.split('-')
                  updateConfig({
                    anioMesA: Number(anioStr),
                    mesA: Number(mesStr),
                  })
                }}
                className="w-full rounded-lg border border-gris-300 dark:border-dark-border bg-blanco dark:bg-dark-canvas px-3 py-2.5 sm:py-2 text-base sm:text-xs font-semibold text-gris-900 dark:text-dark-text focus:outline-none focus:border-guindo-900 dark:focus:border-dorado-400"
              >
                {disponibilidad.meses.map((item) => (
                  <option key={item.periodo} value={item.periodo}>
                    {formatMesNombre(item.mes)} {item.anio}
                  </option>
                ))}
              </select>
            )}

            {config.tipo === 'semana' && (
              <EstadisticasDatePicker
                id="comparativa-semana-a"
                label="Semana A"
                value={config.semanaA}
                onChange={(iso) => updateConfig({ semanaA: iso })}
                selectionMode="week"
                disponibilidad={disponibilidad}
                defaultViewDate={config.semanaA}
              />
            )}

            {config.tipo === 'anio' && (
              <div className="flex items-center gap-2 flex-wrap">
                {disponibilidad.anios.map((anio) => (
                  <button
                    key={anio}
                    type="button"
                    onClick={() => updateConfig({ anioA: anio })}
                    className={`flex-1 min-w-[84px] py-2.5 sm:py-2 rounded-lg text-xs font-bold tabular-nums transition-colors cursor-pointer ${
                      config.anioA === anio
                        ? 'bg-guindo-900 dark:bg-guindo-700 text-blanco shadow-xs'
                        : 'bg-blanco dark:bg-dark-canvas border border-gris-300 dark:border-dark-border text-gris-700 dark:text-dark-text hover:border-dorado-500'
                    }`}
                  >
                    {anio}
                  </button>
                ))}
              </div>
            )}
          </div>

          {/* Swap button */}
          <div className="lg:col-span-1 flex justify-center">
            <button
              type="button"
              onClick={swapPeriods}
              title="Intercambiar Periodo A y Periodo B"
              aria-label="Intercambiar Periodo A y Periodo B"
              className="h-9 w-9 rounded-full border border-gris-300 dark:border-dark-border bg-blanco dark:bg-dark-elevated text-gris-700 dark:text-dark-text hover:border-dorado-500 hover:text-guindo-900 dark:hover:text-dorado-300 flex items-center justify-center shadow-xs transition-all duration-150 active:scale-95 cursor-pointer"
            >
              <ArrowLeftRight className="h-4 w-4 rotate-90 lg:rotate-0 transition-transform" />
            </button>
          </div>

          {/* Periodo B */}
          <div className="lg:col-span-5 rounded-xl border-2 border-dorado-500/45 dark:border-dorado-400/40 bg-dorado-100/35 dark:bg-dorado-500/10 p-3.5 space-y-2.5">
            <div className="flex items-center justify-between gap-2">
              <span className="inline-flex items-center gap-2 text-xs font-bold text-dorado-700 dark:text-dorado-300">
                <span
                  className="h-2.5 w-2.5 rounded-full shrink-0"
                  style={{ backgroundColor: colorB }}
                />
                <span>Periodo B (Referencia)</span>
              </span>
              <span className="text-[11px] font-semibold text-gris-700 dark:text-dark-text truncate">
                {periodoB.label}
              </span>
            </div>

            {config.tipo === 'mes' && (
              <select
                aria-label="Mes y año del Periodo B"
                value={`${config.anioMesB}-${String(config.mesB).padStart(2, '0')}`}
                onChange={(e) => {
                  const [anioStr, mesStr] = e.target.value.split('-')
                  updateConfig({
                    anioMesB: Number(anioStr),
                    mesB: Number(mesStr),
                  })
                }}
                className="w-full rounded-lg border border-gris-300 dark:border-dark-border bg-blanco dark:bg-dark-canvas px-3 py-2.5 sm:py-2 text-base sm:text-xs font-semibold text-gris-900 dark:text-dark-text focus:outline-none focus:border-dorado-500"
              >
                {disponibilidad.meses.map((item) => (
                  <option key={item.periodo} value={item.periodo}>
                    {formatMesNombre(item.mes)} {item.anio}
                  </option>
                ))}
              </select>
            )}

            {config.tipo === 'semana' && (
              <EstadisticasDatePicker
                id="comparativa-semana-b"
                label="Semana B"
                value={config.semanaB}
                onChange={(iso) => updateConfig({ semanaB: iso })}
                selectionMode="week"
                disponibilidad={disponibilidad}
                defaultViewDate={config.semanaB}
                align="right"
              />
            )}

            {config.tipo === 'anio' && (
              <div className="flex items-center gap-2 flex-wrap">
                {disponibilidad.anios.map((anio) => (
                  <button
                    key={anio}
                    type="button"
                    onClick={() => updateConfig({ anioB: anio })}
                    className={`flex-1 min-w-[84px] py-2.5 sm:py-2 rounded-lg text-xs font-bold tabular-nums transition-colors cursor-pointer ${
                      config.anioB === anio
                        ? 'bg-dorado-600 dark:bg-dorado-500 text-blanco shadow-xs'
                        : 'bg-blanco dark:bg-dark-canvas border border-gris-300 dark:border-dark-border text-gris-700 dark:text-dark-text hover:border-dorado-500'
                    }`}
                  >
                    {anio}
                  </button>
                ))}
              </div>
            )}
          </div>
        </div>
        )}

        {hasAvailableData &&
          ((config.tipo === 'mes' && disponibilidad.meses.length < 2) ||
            (config.tipo === 'semana' && disponibilidad.semanas.length < 2) ||
            (config.tipo === 'anio' && disponibilidad.anios.length < 2)) && (
            <p className="text-[11px] text-dorado-700 dark:text-dorado-300 font-medium">
              {config.tipo === 'mes' &&
                'Actualmente solo hay 1 mes con registros cargados; cuando subas más meses aparecerán aquí automáticamente.'}
              {config.tipo === 'semana' &&
                'Actualmente solo hay 1 semana con registros cargados; cuando subas más semanas podrás contrastarlas aquí.'}
              {config.tipo === 'anio' &&
                `Actualmente solo hay datos registrados del año ${disponibilidad.anios[0]}; cuando cargues otro año aparecerá disponible para comparar.`}
            </p>
          )}

        {/* Categorías filter inside compare mode */}
        <div className="flex items-center gap-2 flex-wrap pt-1 border-t border-gris-200/70 dark:border-dark-border">
          <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-gris-700 dark:text-dark-muted mr-1">
            <Tag className="h-3.5 w-3.5 text-dorado-700 dark:text-dorado-300" />
            <span>Filtrar comparativa por categoría:</span>
          </span>
          {state.categorias.map((categoria) => {
            const selected = selectedCatIds.includes(categoria.id)
            return (
              <button
                key={categoria.id}
                type="button"
                onClick={() => void toggleCategoryFilter(categoria.id)}
                className={`px-2.5 py-1 rounded-full text-xs font-semibold border transition-colors cursor-pointer ${
                  selected
                    ? 'bg-guindo-900 dark:bg-guindo-700 text-blanco border-guindo-900 dark:border-guindo-600'
                    : 'bg-blanco dark:bg-dark-elevated text-gris-800 dark:text-dark-muted border-gris-300 dark:border-dark-border hover:border-dorado-600'
                }`}
              >
                {categoria.nombre}
              </button>
            )
          })}
          {selectedCatIds.length === 0 && (
            <span className="text-[11px] text-gris-500 dark:text-dark-muted italic">
              (Todas incluidas)
            </span>
          )}
        </div>
      </section>

      {error && (
        <div
          role="alert"
          className="rounded-xl border border-guindo-700/30 dark:border-guindo-600/60 bg-guindo-50 dark:bg-guindo-950/60 px-4 py-3 text-xs font-semibold text-guindo-900 dark:text-guindo-100"
        >
          {error}
        </div>
      )}

      {isLoading && (!resultadoA || !resultadoB) ? (
        <div className="rounded-2xl border border-gris-200 dark:border-dark-border bg-blanco dark:bg-dark-surface py-16 flex items-center justify-center gap-2 text-sm text-gris-500 dark:text-dark-muted">
          <Loader2 className="h-4 w-4 animate-spin text-guindo-900 dark:text-dorado-300" />
          <span>Calculando comparativa...</span>
        </div>
      ) : (
        resultadoA &&
        resultadoB && (
          <>
            {/* 5 KPI Delta Cards */}
            <div className="space-y-2">
              <div className="flex items-center justify-between gap-2 px-1">
                <span className="text-[11px] font-semibold uppercase tracking-wider text-gris-500 dark:text-dark-muted">
                  Variación de indicadores ({periodoA.label} vs {periodoB.label}) — haz clic para cambiar la métrica en gráficas
                </span>
              </div>

              <section className="grid grid-cols-2 lg:grid-cols-5 gap-2.5 sm:gap-3.5">
                {METRICAS_CONFIG.map((metrica, idx) => {
                  const valA = resultadoA.totales[metrica.key]
                  const valB = resultadoB.totales[metrica.key]
                  const diff = valA - valB
                  const pct = calculatePercentDelta(valA, valB)
                  const isSelected = state.metricaActiva === metrica.key
                  const isPositive = diff > 0
                  const isNegative = diff < 0

                  return (
                    <button
                      key={metrica.key}
                      type="button"
                      onClick={() => setMetricaActiva(metrica.key)}
                      className={`text-left rounded-2xl border p-3.5 sm:p-4 transition-all active:scale-[0.99] cursor-pointer ${
                        idx === 0 ? 'col-span-2 sm:col-span-1' : ''
                      } ${
                        isSelected
                          ? 'bg-guindo-50/90 dark:bg-guindo-950/60 border-guindo-900/65 dark:border-dorado-400/70 shadow-sm ring-1 ring-guindo-900/15 dark:ring-transparent'
                          : 'bg-blanco dark:bg-dark-surface border-gris-300 dark:border-dark-border shadow-xs hover:border-dorado-600/80 hover:shadow-sm'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span
                          className={`text-[10px] sm:text-[11px] font-semibold uppercase tracking-wider truncate ${
                            isSelected
                              ? 'text-guindo-900 dark:text-dorado-300'
                              : 'text-gris-500 dark:text-dark-muted'
                          }`}
                        >
                          {metrica.label}
                        </span>

                        <span
                          className={`inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded-md text-[10px] font-bold tabular-nums shrink-0 ${
                            isPositive
                              ? 'bg-emerald-100 dark:bg-emerald-500/15 text-emerald-800 dark:text-emerald-300'
                              : isNegative
                                ? 'bg-rose-100 dark:bg-rose-500/15 text-rose-800 dark:text-rose-300'
                                : 'bg-gris-100 dark:bg-dark-elevated text-gris-700 dark:text-dark-muted'
                          }`}
                        >
                          {isPositive && <TrendingUp className="h-2.5 w-2.5" />}
                          {isNegative && <TrendingDown className="h-2.5 w-2.5" />}
                          {!isPositive && !isNegative && <Minus className="h-2.5 w-2.5" />}
                          <span>
                            {pct === null
                              ? valA > 0
                                ? '+100%'
                                : '0%'
                              : `${pct > 0 ? '+' : ''}${formatNumberEs(pct, 1)}%`}
                          </span>
                        </span>
                      </div>

                      <div className="mt-2.5 space-y-1">
                        <div className="flex items-baseline justify-between gap-2">
                          <span className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-gris-700 dark:text-dark-muted">
                            <span
                              className="h-2 w-2 rounded-full"
                              style={{ backgroundColor: colorA }}
                            />
                            <span>A</span>
                          </span>
                          <span className="text-base sm:text-lg font-bold tabular-nums text-gris-900 dark:text-dark-text leading-none">
                            {formatNumberEs(valA, metrica.decimals)}{' '}
                            <span className="text-[11px] font-semibold text-dorado-700 dark:text-dorado-300">
                              {metrica.unit}
                            </span>
                          </span>
                        </div>

                        <div className="flex items-baseline justify-between gap-2">
                          <span className="inline-flex items-center gap-1.5 text-[11px] text-gris-500 dark:text-dark-muted">
                            <span
                              className="h-2 w-2 rounded-full"
                              style={{ backgroundColor: colorB }}
                            />
                            <span>B</span>
                          </span>
                          <span className="text-xs font-semibold tabular-nums text-gris-700 dark:text-dark-muted">
                            {formatNumberEs(valB, metrica.decimals)} {metrica.unit}
                          </span>
                        </div>
                      </div>

                      <div className="mt-2 pt-2 border-t border-gris-200/70 dark:border-dark-border text-[11px] text-gris-500 dark:text-dark-muted tabular-nums truncate">
                        Dif:{' '}
                        <strong className="text-gris-800 dark:text-dark-text">
                          {diff > 0 ? '+' : ''}
                          {formatNumberEs(diff, metrica.decimals)} {metrica.unit}
                        </strong>
                      </div>
                    </button>
                  )
                })}
              </section>
            </div>

            {/* Grouped Charts */}
            <div className="grid grid-cols-1 xl:grid-cols-12 gap-4 sm:gap-5">
              <section className="xl:col-span-7 bg-blanco dark:bg-dark-surface rounded-2xl border border-gris-300 dark:border-dark-border shadow-sm p-4 sm:p-5 space-y-4">
                <div>
                  <h3 className="text-sm sm:text-base font-bold text-gris-900 dark:text-dark-text">
                    {subPeriodTitle} · {metricaConfig.label}
                  </h3>
                  <p className="text-xs text-gris-500 dark:text-dark-muted">
                    {periodoA.label} frente a {periodoB.label} en {metricaConfig.shortLabel.toLowerCase()}.
                  </p>
                </div>

                {subPeriodRows.length === 0 ? (
                  <div className="h-[240px] sm:h-[290px] flex items-center justify-center rounded-xl border border-dashed border-gris-300 dark:border-dark-border text-xs text-gris-500 dark:text-dark-muted">
                    Sin registros en los periodos seleccionados.
                  </div>
                ) : (
                  <div className="h-[250px] sm:h-[290px] w-full">
                    <ResponsiveContainer width="100%" height="100%">
                      <BarChart
                        data={subPeriodRows}
                        margin={{ top: 8, right: 8, left: -8, bottom: 4 }}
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
                            <CompareTooltip
                              labelA={periodoA.label}
                              labelB={periodoB.label}
                              metrica={state.metricaActiva}
                              colorA={colorA}
                              colorB={colorB}
                            />
                          }
                        />
                        <Legend
                          wrapperStyle={{ fontSize: 11 }}
                          formatter={(val) =>
                            val === 'periodoA' ? periodoA.label : periodoB.label
                          }
                        />
                        <Bar
                          dataKey="periodoA"
                          name="periodoA"
                          fill={colorA}
                          radius={[5, 5, 0, 0]}
                          maxBarSize={28}
                        />
                        <Bar
                          dataKey="periodoB"
                          name="periodoB"
                          fill={colorB}
                          radius={[5, 5, 0, 0]}
                          maxBarSize={28}
                        />
                      </BarChart>
                    </ResponsiveContainer>
                  </div>
                )}
              </section>

              <section className="xl:col-span-5 bg-blanco dark:bg-dark-surface rounded-2xl border border-gris-300 dark:border-dark-border shadow-sm p-4 sm:p-5 space-y-4">
                <div>
                  <h3 className="text-sm sm:text-base font-bold text-gris-900 dark:text-dark-text">
                    Comparativa por categoría
                  </h3>
                  <p className="text-xs text-gris-500 dark:text-dark-muted">
                    Origen de solicitud en {metricaConfig.unit}.
                  </p>
                </div>

                {categoriaCompareRows.length === 0 ? (
                  <div className="h-[240px] sm:h-[290px] flex items-center justify-center rounded-xl border border-dashed border-gris-300 dark:border-dark-border text-xs text-gris-500 dark:text-dark-muted">
                    Sin datos de categorías en estos periodos.
                  </div>
                ) : (
                  <div className="h-[250px] sm:h-[290px] w-full">
                    <ResponsiveContainer width="100%" height="100%">
                      <BarChart
                        data={categoriaCompareRows}
                        layout="vertical"
                        margin={{ top: 6, right: 10, left: 0, bottom: 4 }}
                      >
                        <CartesianGrid
                          strokeDasharray="3 3"
                          stroke={colors.grid}
                          horizontal={false}
                        />
                        <XAxis
                          type="number"
                          tick={{ fill: colors.axisText, fontSize: 10 }}
                          tickLine={false}
                          axisLine={{ stroke: colors.grid }}
                          tickFormatter={(val: number) => formatCompactEs(val)}
                        />
                        <YAxis
                          type="category"
                          dataKey="label"
                          width={88}
                          tick={{ fill: colors.axisText, fontSize: 10, fontWeight: 600 }}
                          tickLine={false}
                          axisLine={false}
                        />
                        <Tooltip
                          cursor={{ fill: colors.cursorFill }}
                          content={
                            <CompareTooltip
                              labelA={periodoA.label}
                              labelB={periodoB.label}
                              metrica={state.metricaActiva}
                              colorA={colorA}
                              colorB={colorB}
                            />
                          }
                        />
                        <Legend
                          wrapperStyle={{ fontSize: 11 }}
                          formatter={(val) =>
                            val === 'periodoA' ? periodoA.label : periodoB.label
                          }
                        />
                        <Bar
                          dataKey="periodoA"
                          name="periodoA"
                          fill={colorA}
                          radius={[0, 5, 5, 0]}
                          barSize={14}
                        />
                        <Bar
                          dataKey="periodoB"
                          name="periodoB"
                          fill={colorB}
                          radius={[0, 5, 5, 0]}
                          barSize={14}
                        />
                      </BarChart>
                    </ResponsiveContainer>
                  </div>
                )}
              </section>
            </div>

            {/* Acciones en sitio (referencia de frecuencia) */}
            {accionCompareRows.length > 0 && (
              <section className="bg-blanco dark:bg-dark-surface rounded-2xl border border-gris-300 dark:border-dark-border shadow-sm overflow-hidden">
                <div className="px-4 sm:px-5 py-3.5 sm:py-4 border-b border-gris-300 dark:border-dark-border flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <div className="flex items-center gap-2 flex-wrap">
                      <h3 className="text-sm sm:text-base font-bold text-gris-900 dark:text-dark-text">
                        Frecuencia de acciones en sitio
                      </h3>
                      <span className="px-2 py-0.5 rounded-full text-[10px] font-semibold bg-gris-100 dark:bg-dark-elevated text-gris-700 dark:text-dark-muted border border-gris-300 dark:border-dark-border">
                        Solo referencia
                      </span>
                    </div>
                    <p className="text-xs text-gris-500 dark:text-dark-muted mt-0.5">
                      Número de actividades en las que se marcó cada acción (BM, CZ, PB, LB…) entre {periodoA.label} y {periodoB.label}.
                    </p>
                  </div>
                </div>

                {/* Vista móvil en tarjetas */}
                <div className="md:hidden divide-y divide-gris-300/75 dark:divide-dark-border/70">
                  {accionCompareRows.map((row) => {
                    const diff = row.valA - row.valB
                    return (
                      <div key={row.clave} className="p-3.5 space-y-2 text-xs">
                        <div className="flex items-center justify-between gap-2">
                          <div className="flex items-center gap-2 min-w-0">
                            <span className="px-2 py-0.5 rounded bg-gris-100 dark:bg-dark-elevated text-gris-900 dark:text-dark-text border border-gris-200 dark:border-dark-border font-bold text-[11px] shrink-0">
                              {row.clave}
                            </span>
                            <span className="font-semibold text-gris-900 dark:text-dark-text truncate">
                              {row.nombre}
                            </span>
                          </div>
                          <span
                            className={`shrink-0 tabular-nums font-bold text-[11px] ${
                              diff > 0
                                ? 'text-emerald-700 dark:text-emerald-300'
                                : diff < 0
                                  ? 'text-rose-700 dark:text-rose-300'
                                  : 'text-gris-500 dark:text-dark-muted'
                            }`}
                          >
                            {diff > 0 ? '+' : ''}
                            {formatNumberEs(diff, 0)}
                            {row.delta !== null
                              ? ` (${row.delta > 0 ? '+' : ''}${formatNumberEs(row.delta, 1)}%)`
                              : ''}
                          </span>
                        </div>
                        <div className="grid grid-cols-2 gap-2 rounded-lg bg-gris-100/70 dark:bg-dark-canvas/50 px-2.5 py-1.5 text-[11px] tabular-nums">
                          <div className="flex items-center justify-between gap-1">
                            <span className="text-gris-500 dark:text-dark-muted truncate">
                              {periodoA.label}
                            </span>
                            <strong className="text-gris-900 dark:text-dark-text shrink-0">
                              {formatNumberEs(row.valA, 0)}
                            </strong>
                          </div>
                          <div className="flex items-center justify-between gap-1 border-l border-gris-300/70 dark:border-dark-border pl-2">
                            <span className="text-gris-500 dark:text-dark-muted truncate">
                              {periodoB.label}
                            </span>
                            <span className="font-semibold text-gris-700 dark:text-dark-muted shrink-0">
                              {formatNumberEs(row.valB, 0)}
                            </span>
                          </div>
                        </div>
                      </div>
                    )
                  })}
                </div>

                {/* Vista escritorio en tabla */}
                <div className="hidden md:block overflow-x-auto">
                  <table className="w-full text-left border-collapse text-xs">
                    <thead>
                      <tr className="bg-gris-100 dark:bg-dark-elevated/90 text-[10px] font-bold uppercase tracking-wider text-gris-700 dark:text-dorado-300/90 border-b border-gris-300 dark:border-dark-border">
                        <th className="py-3 px-4">Clave</th>
                        <th className="py-3 px-4">Acción realizada en sitio</th>
                        <th className="py-3 px-4 text-right">{periodoA.label}</th>
                        <th className="py-3 px-4 text-right">{periodoB.label}</th>
                        <th className="py-3 px-4 text-right">Diferencia</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-gris-300/75 dark:divide-dark-border/70">
                      {accionCompareRows.map((row) => {
                        const diff = row.valA - row.valB
                        return (
                          <tr
                            key={row.clave}
                            className="hover:bg-guindo-50/40 dark:hover:bg-dark-elevated/50"
                          >
                            <td className="py-2.5 px-4">
                              <span className="px-2 py-0.5 rounded bg-gris-100 dark:bg-dark-elevated text-gris-900 dark:text-dark-text border border-gris-200 dark:border-dark-border font-bold text-[11px]">
                                {row.clave}
                              </span>
                            </td>
                            <td className="py-2.5 px-4 font-semibold text-gris-900 dark:text-dark-text">
                              {row.nombre}
                            </td>
                            <td className="py-2.5 px-4 text-right font-bold tabular-nums text-gris-900 dark:text-dark-text">
                              {formatNumberEs(row.valA, 0)} act.
                            </td>
                            <td className="py-2.5 px-4 text-right tabular-nums text-gris-700 dark:text-dark-muted">
                              {formatNumberEs(row.valB, 0)} act.
                            </td>
                            <td className="py-2.5 px-4 text-right tabular-nums font-bold">
                              <span
                                className={
                                  diff > 0
                                    ? 'text-emerald-700 dark:text-emerald-300'
                                    : diff < 0
                                      ? 'text-rose-700 dark:text-rose-300'
                                      : 'text-gris-500 dark:text-dark-muted'
                                }
                              >
                                {diff > 0 ? '+' : ''}
                                {formatNumberEs(diff, 0)} act.
                                {row.delta !== null
                                  ? ` (${row.delta > 0 ? '+' : ''}${formatNumberEs(row.delta, 1)}%)`
                                  : ''}
                              </span>
                            </td>
                          </tr>
                        )
                      })}
                    </tbody>
                  </table>
                </div>
              </section>
            )}
          </>
        )
      )}
    </div>
  )
}
