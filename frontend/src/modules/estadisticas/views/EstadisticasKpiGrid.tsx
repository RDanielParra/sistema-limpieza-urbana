import {
  Box,
  ClipboardList,
  Layers,
  Ruler,
  Scale,
} from 'lucide-react'
import { useMemo } from 'react'
import { useEstadisticasController } from '../hooks/useEstadisticasController'
import {
  formatNumberEs,
  METRICAS_CONFIG,
  type MetricaEstadistica,
  type TotalesAcumuladosDto,
} from '../models/estadisticas.model'

function renderMetricaIcon(metrica: MetricaEstadistica) {
  switch (metrica) {
    case 'kg':
      return <Scale className="h-4.5 w-4.5" />
    case 'm3':
      return <Box className="h-4.5 w-4.5" />
    case 'ml':
      return <Ruler className="h-4.5 w-4.5" />
    case 'm2':
      return <Layers className="h-4.5 w-4.5" />
    case 'totalRegistros':
      return <ClipboardList className="h-4.5 w-4.5" />
  }
}

export function EstadisticasKpiGrid() {
  const { state, setMetricaActiva } = useEstadisticasController()

  // Cuando cambia únicamente el filtro de categorías y el periodo ya está cargado,
  // calculamos al instante los totales exactos desde porCategoriaPeriodo (0 ms).
  const totales = useMemo<TotalesAcumuladosDto | undefined>(() => {
    const loaded = state.estadisticas?.totales
    if (!loaded) return undefined

    const sameTemporal =
      state.filtrosCargados !== null &&
      (state.filtros.fechaInicio ?? '') ===
        (state.filtrosCargados.fechaInicio ?? '') &&
      (state.filtros.fechaFin ?? '') ===
        (state.filtrosCargados.fechaFin ?? '') &&
      state.filtros.mes === state.filtrosCargados.mes &&
      state.filtros.anio === state.filtrosCargados.anio

    if (!sameTemporal || state.porCategoriaPeriodo.length === 0) {
      return loaded
    }

    const activeCatIds = state.filtros.categoriaIds ?? []
    const subset =
      activeCatIds.length > 0
        ? state.porCategoriaPeriodo.filter((cat) =>
            activeCatIds.includes(cat.categoriaId),
          )
        : state.porCategoriaPeriodo

    return subset.reduce<TotalesAcumuladosDto>(
      (acc, cat) => ({
        totalRegistros: acc.totalRegistros + cat.totalRegistros,
        ml: acc.ml + cat.ml,
        m2: acc.m2 + cat.m2,
        m3: acc.m3 + cat.m3,
        kg: acc.kg + cat.kg,
      }),
      { totalRegistros: 0, ml: 0, m2: 0, m3: 0, kg: 0 },
    )
  }, [
    state.estadisticas?.totales,
    state.filtros,
    state.filtrosCargados,
    state.porCategoriaPeriodo,
  ])

  if (state.isLoadingDashboard && !totales) {
    return (
      <section
        aria-label="Cargando indicadores principales"
        className="grid grid-cols-2 lg:grid-cols-5 gap-2.5 sm:gap-3.5"
      >
        {METRICAS_CONFIG.map((item, idx) => (
          <div
            key={item.key}
            className={`rounded-2xl bg-blanco dark:bg-dark-surface border border-gris-300 dark:border-dark-border shadow-xs p-3.5 sm:p-4 animate-pulse space-y-3 ${
              idx === 0 ? 'col-span-2 sm:col-span-1' : ''
            }`}
          >
            <div className="flex items-center justify-between">
              <div className="h-3 w-20 sm:w-24 rounded bg-gris-200 dark:bg-dark-elevated" />
              <div className="h-7 w-7 sm:h-8 sm:w-8 rounded-lg bg-gris-200 dark:bg-dark-elevated" />
            </div>
            <div className="h-6 sm:h-7 w-24 sm:w-28 rounded bg-gris-200 dark:bg-dark-elevated" />
            <div className="h-3 w-28 sm:w-36 rounded bg-gris-100 dark:bg-dark-elevated/70" />
          </div>
        ))}
      </section>
    )
  }

  return (
    <section
      aria-label="Totales acumulados"
      className="grid grid-cols-2 lg:grid-cols-5 gap-2.5 sm:gap-3.5"
    >
      {METRICAS_CONFIG.map((metrica, idx) => {
        const isSelected = state.metricaActiva === metrica.key
        const rawValue = totales ? totales[metrica.key] : 0
        const toneladasLabel =
          metrica.key === 'kg' && rawValue >= 1000
            ? `${formatNumberEs(rawValue / 1000, 1)} t`
            : null

        return (
          <button
            key={metrica.key}
            type="button"
            onClick={() => setMetricaActiva(metrica.key)}
            aria-pressed={isSelected}
            className={`group text-left rounded-2xl border p-3.5 sm:p-4 transition-all duration-200 active:scale-[0.99] cursor-pointer focus:outline-none focus:ring-2 focus:ring-dorado-500/40 ${
              idx === 0 ? 'col-span-2 sm:col-span-1' : ''
            } ${
              isSelected
                ? 'bg-guindo-50/90 dark:bg-guindo-950/60 border-guindo-900/65 dark:border-dorado-400/70 shadow-sm ring-1 ring-guindo-900/15 dark:ring-transparent'
                : 'bg-blanco dark:bg-dark-surface border-gris-300 dark:border-dark-border shadow-xs hover:border-dorado-600/80 dark:hover:border-dorado-400/45 hover:shadow-sm'
            }`}
          >
            <div className="flex items-start justify-between gap-2">
              <div className="min-w-0">
                <span
                  className={`block text-[10px] sm:text-[11px] font-semibold uppercase tracking-wider truncate ${
                    isSelected
                      ? 'text-guindo-900 dark:text-dorado-300'
                      : 'text-gris-500 dark:text-dark-muted'
                  }`}
                >
                  {metrica.label}
                </span>
              </div>

              <div
                className={`h-7 w-7 sm:h-8 sm:w-8 rounded-lg flex items-center justify-center shrink-0 transition-colors ${
                  isSelected
                    ? 'bg-guindo-900 dark:bg-guindo-700 text-blanco'
                    : 'bg-guindo-100/80 dark:bg-dark-elevated text-guindo-900 dark:text-dorado-300 group-hover:bg-guindo-100 dark:group-hover:bg-guindo-900/50'
                }`}
              >
                {renderMetricaIcon(metrica.key)}
              </div>
            </div>

            <div className="mt-2 sm:mt-2.5 flex items-baseline gap-1.5 flex-wrap">
              <span className="text-xl sm:text-2xl font-bold tabular-nums text-gris-900 dark:text-dark-text leading-none">
                {formatNumberEs(rawValue, metrica.decimals)}
              </span>
              <span className="text-[11px] sm:text-xs font-semibold text-dorado-700 dark:text-dorado-300">
                {metrica.unit}
              </span>
              {toneladasLabel && (
                <span className="ml-auto px-1.5 py-0.5 rounded-md text-[10px] font-semibold bg-dorado-100 dark:bg-dorado-500/15 text-dorado-700 dark:text-dorado-300 tabular-nums">
                  {toneladasLabel}
                </span>
              )}
            </div>

            <div className="mt-1.5 sm:mt-2 flex items-center justify-between gap-2">
              <span className="text-[10px] sm:text-[11px] text-gris-500 dark:text-dark-muted truncate">
                {metrica.description}
              </span>
              {isSelected && (
                <span className="px-1.5 py-0.5 rounded-full text-[9px] font-bold bg-guindo-900 dark:bg-dorado-400 text-blanco dark:text-gris-950 shrink-0">
                  En gráfica
                </span>
              )}
            </div>
          </button>
        )
      })}
    </section>
  )
}
