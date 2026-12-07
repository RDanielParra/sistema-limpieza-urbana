import { ImageDown, Loader2, PieChart as PieChartIcon, RotateCcw } from 'lucide-react'
import { useMemo, useState } from 'react'
import {
  Cell,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
} from 'recharts'
import { useThemeController } from '../../core/hooks/useThemeController'
import { useEstadisticasController } from '../hooks/useEstadisticasController'
import {
  formatCompactEs,
  formatMetricaValue,
  formatNumberEs,
  getMetricaConfig,
  type EstadisticaCategoriaDto,
  type MetricaEstadistica,
} from '../models/estadisticas.model'
import {
  downloadCanvasAsPng,
  renderHorizontalBarsCanvas,
} from '../utils/chartImageExport'
import {
  buildCategoriaCaption,
  describePeriodoHumano,
  formatActividadesCount,
} from '../utils/estadisticasResumenTexto'
import { getCategoryColor } from './chartTheme'

interface CategoriaChartRow extends EstadisticaCategoriaDto {
  valor: number
  porcentaje: number
  color: string
}

interface CategoriaTooltipProps {
  active?: boolean
  payload?: ReadonlyArray<{ payload: CategoriaChartRow }>
  metricaActiva: MetricaEstadistica
}

function CategoriaTooltip({
  active,
  payload,
  metricaActiva,
}: CategoriaTooltipProps) {
  if (!active || !payload || payload.length === 0) return null
  const item = payload[0].payload

  return (
    <div className="rounded-xl border border-gris-300 dark:border-dark-border bg-blanco dark:bg-dark-elevated shadow-xl px-3.5 py-2.5 text-xs min-w-[190px]">
      <div className="flex items-center gap-2 font-bold text-gris-900 dark:text-dark-text border-b border-gris-300/80 dark:border-dark-border pb-1.5 mb-1.5">
        <span
          className="h-2.5 w-2.5 rounded-full shrink-0"
          style={{ backgroundColor: item.color }}
        />
        <span>{item.categoria}</span>
      </div>
      <div className="space-y-1 text-gris-600 dark:text-dark-muted">
        <div className="flex justify-between gap-4 font-bold text-guindo-900 dark:text-dorado-300">
          <span>{getMetricaConfig(metricaActiva).shortLabel}</span>
          <span className="tabular-nums">
            {formatMetricaValue(item.valor, metricaActiva)}
          </span>
        </div>
        <div className="flex justify-between gap-4">
          <span>Participación</span>
          <span className="tabular-nums font-semibold">
            {formatNumberEs(item.porcentaje, 1)}%
          </span>
        </div>
        <div className="flex justify-between gap-4">
          <span>Actividades realizadas</span>
          <span className="tabular-nums">
            {formatNumberEs(item.totalRegistros, 0)}
          </span>
        </div>
      </div>
    </div>
  )
}

export function EstadisticasCategoriaChart() {
  const { isDark } = useThemeController()
  const { state, applyFilters, toggleCategoryFilter } =
    useEstadisticasController()
  const [isExportingPng, setIsExportingPng] = useState(false)
  const metricaConfig = getMetricaConfig(state.metricaActiva)

  // Mantiene siempre todos los tipos del periodo visibles aunque haya uno o más filtrados
  const { rows, totalMetrica } = useMemo(() => {
    const source =
      state.porCategoriaPeriodo.length > 0
        ? state.porCategoriaPeriodo
        : (state.estadisticas?.porCategoria ?? [])
    const total = source.reduce((acc, item) => acc + item[state.metricaActiva], 0)
    const mapped: CategoriaChartRow[] = source
      .map((item) => {
        const valor = item[state.metricaActiva]
        return {
          ...item,
          valor,
          porcentaje: total > 0 ? (valor / total) * 100 : 0,
          color: getCategoryColor(item.categoria, isDark),
        }
      })
      .sort((a, b) => b.valor - a.valor)

    return { rows: mapped, totalMetrica: total }
  }, [state.porCategoriaPeriodo, state.estadisticas, state.metricaActiva, isDark])

  const selectedIds = useMemo(
    () => state.filtros.categoriaIds ?? [],
    [state.filtros.categoriaIds],
  )
  const hasSelection = selectedIds.length > 0
  const selectedMetricaTotal = useMemo(() => {
    if (!hasSelection) return totalMetrica
    return rows
      .filter((item) => selectedIds.includes(item.categoriaId))
      .reduce((acc, item) => acc + item.valor, 0)
  }, [hasSelection, rows, selectedIds, totalMetrica])
  const selectedPct =
    totalMetrica > 0 ? (selectedMetricaTotal / totalMetrica) * 100 : 0
  const periodoLabel = describePeriodoHumano(state.filtros)

  const handleClearCategories = () => {
    void applyFilters({
      ...state.filtros,
      categoriaIds: undefined,
    })
  }

  const handleDownloadPng = async () => {
    if (rows.length === 0) return
    setIsExportingPng(true)
    try {
      const caption = buildCategoriaCaption(
        state.metricaActiva,
        periodoLabel,
        rows,
      )
      const canvas = await renderHorizontalBarsCanvas(
        rows.map((item) => ({
          label: item.categoria,
          value: item.valor,
          valueLabel: `${formatMetricaValue(item.valor, state.metricaActiva)} (${formatNumberEs(item.porcentaje, 1)}%)`,
          secondaryLabel: formatActividadesCount(item.totalRegistros),
          color: getCategoryColor(item.categoria, false),
        })),
        {
          title: `Por tipo de solicitud · ${metricaConfig.label}`,
          subtitle: `Periodo: ${periodoLabel}`,
          description: caption,
        },
      )
      await downloadCanvasAsPng(
        canvas,
        `grafica_categorias_${state.metricaActiva}.png`,
      )
    } finally {
      setIsExportingPng(false)
    }
  }

  return (
    <section className="bg-blanco dark:bg-dark-surface rounded-2xl border border-gris-300 dark:border-dark-border shadow-sm p-4 sm:p-5 flex flex-col gap-4 transition-colors duration-200">
      <div className="flex items-start justify-between gap-3">
        <div className="flex items-start gap-2.5">
          <div className="h-9 w-9 rounded-xl bg-dorado-100 dark:bg-dorado-500/15 text-dorado-700 dark:text-dorado-300 border border-dorado-500/35 dark:border-dorado-400/25 flex items-center justify-center shrink-0">
            <PieChartIcon className="h-4.5 w-4.5" />
          </div>
          <div>
            <h2 className="text-sm sm:text-base font-bold text-gris-900 dark:text-dark-text">
              Por tipo de solicitud
            </h2>
            <p className="text-xs text-gris-500 dark:text-dark-muted flex items-center gap-1.5 flex-wrap">
              <span>
                Cómo se reparte {metricaConfig.label.toLowerCase()} ({metricaConfig.unit}). Toca una opción para enfatizar y filtrar.
              </span>
              {state.isLoadingDashboard && rows.length > 0 && (
                <Loader2 className="h-3 w-3 animate-spin text-guindo-900 dark:text-dorado-300 inline-block shrink-0" />
              )}
            </p>
          </div>
        </div>

        <div className="no-print flex items-center gap-1.5 shrink-0">
          {hasSelection && (
            <button
              type="button"
              onClick={handleClearCategories}
              title="Mostrar todos los tipos de solicitud"
              className="inline-flex items-center gap-1 rounded-lg border border-dorado-500/50 bg-dorado-100/50 dark:bg-dorado-500/15 hover:bg-dorado-100 dark:hover:bg-dorado-500/25 text-dorado-700 dark:text-dorado-300 px-2.5 py-1.5 text-xs font-semibold transition-colors cursor-pointer"
            >
              <RotateCcw className="h-3 w-3" />
              <span>Ver todos</span>
            </button>
          )}

          <button
            type="button"
            disabled={isExportingPng || rows.length === 0}
            onClick={() => void handleDownloadPng()}
            title="Descargar gráfica como imagen PNG con descripción"
            className="inline-flex items-center gap-1.5 rounded-lg border border-gris-300 dark:border-dark-border bg-blanco dark:bg-dark-elevated hover:border-dorado-500 text-gris-700 dark:text-dark-text hover:text-guindo-900 dark:hover:text-dorado-300 px-2.5 py-1.5 text-xs font-semibold transition-colors disabled:opacity-50 cursor-pointer shrink-0"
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

      {rows.length === 0 ? (
        <div className="flex-1 min-h-[220px] sm:min-h-[260px] flex flex-col items-center justify-center rounded-xl border border-dashed border-gris-300 dark:border-dark-border text-center px-4">
          <p className="text-sm font-semibold text-gris-700 dark:text-dark-text">
            Sin datos por categoría
          </p>
          <p className="text-xs text-gris-500 dark:text-dark-muted mt-1">
            No existen actividades realizadas coincidentes con los filtros aplicados.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-12 gap-4 items-center flex-1">
          <div className="md:col-span-5 relative h-[210px] sm:h-[230px]">
            {/* Etiqueta central en z-0 para que el Tooltip (z-30) siempre flote limpio por encima */}
            <div className="pointer-events-none absolute inset-0 z-0 flex flex-col items-center justify-center text-center px-3">
              <span className="text-[10px] font-semibold uppercase tracking-wider text-gris-500 dark:text-dark-muted">
                {hasSelection ? 'Selección' : 'Total'}
              </span>
              <span className="text-lg font-bold tabular-nums text-gris-900 dark:text-dark-text leading-tight transition-all duration-200">
                {formatCompactEs(selectedMetricaTotal)}
              </span>
              <span className="text-[11px] font-semibold text-dorado-700 dark:text-dorado-300 tabular-nums">
                {hasSelection
                  ? `${metricaConfig.unit} · ${formatNumberEs(selectedPct, 0)}%`
                  : metricaConfig.unit}
              </span>
            </div>

            <div className="relative z-10 h-full w-full">
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie
                    data={rows}
                    dataKey="valor"
                    nameKey="categoria"
                    cx="50%"
                    cy="50%"
                    innerRadius={54}
                    outerRadius={82}
                    paddingAngle={3}
                    stroke="none"
                    animationDuration={280}
                  >
                    {rows.map((entry) => {
                      const isFiltered = selectedIds.includes(entry.categoriaId)
                      const isDimmed = hasSelection && !isFiltered
                      return (
                        <Cell
                          key={entry.categoriaId}
                          fill={entry.color}
                          fillOpacity={isDimmed ? 0.22 : 1}
                          stroke={
                            isFiltered
                              ? isDark
                                ? '#f5f0e8'
                                : '#1f2937'
                              : 'none'
                          }
                          strokeWidth={isFiltered ? 2 : 0}
                          style={{
                            transition:
                              'fill-opacity 220ms ease, stroke-width 200ms ease',
                          }}
                          className="cursor-pointer outline-none"
                          onClick={() => void toggleCategoryFilter(entry.categoriaId)}
                        />
                      )
                    })}
                  </Pie>
                  <Tooltip
                    wrapperStyle={{ zIndex: 30, pointerEvents: 'none' }}
                    content={
                      <CategoriaTooltip metricaActiva={state.metricaActiva} />
                    }
                  />
                </PieChart>
              </ResponsiveContainer>
            </div>
          </div>

          <div className="md:col-span-7 space-y-2.5">
            {rows.map((item) => {
              const isFiltered = selectedIds.includes(item.categoriaId)
              const isDimmed = hasSelection && !isFiltered
              return (
                <button
                  key={item.categoriaId}
                  type="button"
                  aria-pressed={isFiltered}
                  onClick={() => void toggleCategoryFilter(item.categoriaId)}
                  className={`w-full text-left rounded-xl border p-3 transition-all duration-200 active:scale-[0.99] cursor-pointer ${
                    isFiltered
                      ? 'border-guindo-900/70 dark:border-dorado-400/80 bg-guindo-50/85 dark:bg-guindo-950/55 ring-1 ring-guindo-900/15 dark:ring-dorado-400/20 shadow-xs opacity-100'
                      : isDimmed
                        ? 'border-gris-300/80 dark:border-dark-border/80 bg-gris-100/40 dark:bg-dark-canvas/35 opacity-55 hover:opacity-90 hover:border-dorado-600/60'
                        : 'border-gris-300 dark:border-dark-border bg-gris-100/60 dark:bg-dark-canvas/50 hover:border-dorado-600/70 opacity-100'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2 text-xs">
                    <span className="inline-flex items-center gap-2 font-semibold text-gris-900 dark:text-dark-text min-w-0">
                      <span
                        className="h-2.5 w-2.5 rounded-full shrink-0 transition-transform duration-200"
                        style={{
                          backgroundColor: item.color,
                          transform: isFiltered ? 'scale(1.18)' : 'scale(1)',
                        }}
                      />
                      <span className="truncate">{item.categoria}</span>
                      {isFiltered && (
                        <span className="px-1.5 py-0.5 rounded-full text-[9px] font-bold bg-guindo-900 dark:bg-dorado-400 text-blanco dark:text-gris-950 shrink-0">
                          Activo
                        </span>
                      )}
                    </span>
                    <span className="font-bold tabular-nums text-gris-900 dark:text-dark-text shrink-0">
                      {formatMetricaValue(item.valor, state.metricaActiva)}
                    </span>
                  </div>

                  <div className="mt-2 h-1.5 w-full rounded-full bg-gris-200 dark:bg-dark-elevated overflow-hidden">
                    <div
                      className="h-full rounded-full transition-all duration-300"
                      style={{
                        width: `${Math.max(item.porcentaje, 2)}%`,
                        backgroundColor: item.color,
                      }}
                    />
                  </div>

                  <div className="mt-1.5 flex items-center justify-between text-[11px] text-gris-500 dark:text-dark-muted tabular-nums">
                    <span>{formatActividadesCount(item.totalRegistros)}</span>
                    <span className="font-semibold text-gris-700 dark:text-dark-text/90">
                      {formatNumberEs(item.porcentaje, 1)}%
                    </span>
                  </div>
                </button>
              )
            })}
          </div>
        </div>
      )}
    </section>
  )
}
