import {
  AlertCircle,
  BarChart3,
  Clock,
  FlaskConical,
  GitCompareArrows,
  RefreshCw,
  Search,
  X,
} from 'lucide-react'
import { useState } from 'react'
import { EstadisticasProvider } from '../context/EstadisticasProvider'
import { useEstadisticasController } from '../hooks/useEstadisticasController'
import { getMetricaConfig } from '../models/estadisticas.model'
import { EstadisticasActividadChart } from './EstadisticasActividadChart'
import { EstadisticasBuscadorPanel } from './EstadisticasBuscadorPanel'
import { EstadisticasCategoriaChart } from './EstadisticasCategoriaChart'
import { EstadisticasComparativaPanel } from './EstadisticasComparativaPanel'
import { EstadisticasFiltersBar } from './EstadisticasFiltersBar'
import { EstadisticasKpiGrid } from './EstadisticasKpiGrid'
import { EstadisticasSeriesChart } from './EstadisticasSeriesChart'

type DashboardViewMode = 'general' | 'comparar' | 'buscar'

function EstadisticasDashboardContent() {
  const {
    state,
    refreshDashboard,
    clearErrors,
  } = useEstadisticasController()
  const [viewMode, setViewMode] = useState<DashboardViewMode>('general')

  const activeError = state.errorDashboard ?? state.errorRegistros
  const metricaConfig = getMetricaConfig(state.metricaActiva)

  return (
    <div className="space-y-5">
      <section className="bg-blanco dark:bg-dark-surface rounded-2xl border border-gris-300 dark:border-dark-border shadow-sm overflow-hidden transition-colors duration-200">
        <div className="h-1.5 bg-gradient-to-r from-guindo-900 via-dorado-500 to-guindo-900 dark:from-guindo-700 dark:via-dorado-400/80 dark:to-guindo-700" />

        <div className="p-5 sm:p-6 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="flex items-start gap-3.5">
            <div className="h-11 w-11 rounded-xl bg-guindo-100 dark:bg-guindo-900/50 text-guindo-900 dark:text-dorado-300 border border-guindo-900/15 dark:border-guindo-700/60 flex items-center justify-center shrink-0">
              <BarChart3 className="h-5 w-5" />
            </div>
            <div>
              <div className="flex items-center gap-2 flex-wrap">
                <span className="text-[11px] font-semibold uppercase tracking-[0.16em] text-dorado-700 dark:text-dorado-300">
                  Tablero de indicadores operativos
                </span>
                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-semibold bg-dorado-100/90 dark:bg-dorado-500/15 text-dorado-700 dark:text-dorado-300 border border-dorado-500/40">
                  <FlaskConical className="h-2.5 w-2.5" />
                  <span>Datos simulados</span>
                </span>
              </div>
              <h1 className="text-2xl font-bold text-gris-900 dark:text-dark-text">
                Estadísticas Operativas
              </h1>
              <p className="text-xs sm:text-sm text-gris-500 dark:text-dark-muted">
                Consulta acumulados de limpieza urbana, compara periodos y busca actividades por ubicación, folio CIGA, oficio o cuadrilla.
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2.5 flex-wrap shrink-0">
            {state.ultimaActualizacion && viewMode === 'general' && (
              <span className="inline-flex items-center gap-1.5 text-[11px] font-medium text-gris-500 dark:text-dark-muted mr-1 tabular-nums">
                <Clock className="h-3.5 w-3.5 text-dorado-700 dark:text-dorado-300" />
                <span>Actualizado {state.ultimaActualizacion}</span>
              </span>
            )}

            {viewMode === 'general' && (
              <button
                type="button"
                disabled={state.isLoadingDashboard}
                onClick={() => void refreshDashboard()}
                className="inline-flex items-center gap-1.5 rounded-lg bg-guindo-900 hover:bg-guindo-800 dark:bg-guindo-700 dark:hover:bg-guindo-600 text-blanco px-4 py-2 text-xs font-semibold shadow-xs transition-colors disabled:opacity-60 cursor-pointer"
              >
                <RefreshCw
                  className={`h-3.5 w-3.5 ${
                    state.isLoadingDashboard ? 'animate-spin' : ''
                  }`}
                />
                <span>Actualizar</span>
              </button>
            )}
          </div>
        </div>

        <div className="px-5 sm:px-6 py-2.5 border-t border-gris-300/80 dark:border-dark-border bg-gris-100/75 dark:bg-dark-canvas/45 flex flex-wrap items-center justify-between gap-3">
          <div
            role="tablist"
            aria-label="Secciones del módulo de estadísticas"
            className="inline-flex flex-wrap rounded-xl bg-blanco dark:bg-dark-surface p-1 border border-gris-300 dark:border-dark-border shadow-xs gap-0.5"
          >
            <button
              type="button"
              role="tab"
              aria-selected={viewMode === 'general'}
              onClick={() => setViewMode('general')}
              className={`inline-flex items-center gap-2 px-3.5 py-1.5 rounded-lg text-xs font-semibold transition-all cursor-pointer ${
                viewMode === 'general'
                  ? 'bg-guindo-900 dark:bg-guindo-700 text-blanco shadow-xs'
                  : 'text-gris-700 dark:text-dark-muted hover:text-guindo-900 dark:hover:text-dark-text'
              }`}
            >
              <BarChart3 className="h-3.5 w-3.5" />
              <span>Resumen general</span>
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={viewMode === 'comparar'}
              onClick={() => setViewMode('comparar')}
              className={`inline-flex items-center gap-2 px-3.5 py-1.5 rounded-lg text-xs font-semibold transition-all cursor-pointer ${
                viewMode === 'comparar'
                  ? 'bg-guindo-900 dark:bg-guindo-700 text-blanco shadow-xs'
                  : 'text-gris-700 dark:text-dark-muted hover:text-guindo-900 dark:hover:text-dark-text'
              }`}
            >
              <GitCompareArrows className="h-3.5 w-3.5" />
              <span>Comparar periodos</span>
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={viewMode === 'buscar'}
              onClick={() => setViewMode('buscar')}
              className={`inline-flex items-center gap-2 px-3.5 py-1.5 rounded-lg text-xs font-semibold transition-all cursor-pointer ${
                viewMode === 'buscar'
                  ? 'bg-guindo-900 dark:bg-guindo-700 text-blanco shadow-xs'
                  : 'text-gris-700 dark:text-dark-muted hover:text-guindo-900 dark:hover:text-dark-text'
              }`}
            >
              <Search className="h-3.5 w-3.5" />
              <span>Buscar ubicación / folio</span>
            </button>
          </div>

          <span className="text-[11px] font-medium text-gris-600 dark:text-dark-muted">
            {viewMode === 'general' &&
              'Totales acumulados, evolución temporal adaptable y desglose por categoría.'}
            {viewMode === 'comparar' &&
              'Contrasta meses, semanas o años lado a lado con porcentajes de variación.'}
            {viewMode === 'buscar' &&
              'Localiza actividades por calle, colonia, folio CIGA, oficio o cuadrilla.'}
          </span>
        </div>
      </section>

      {activeError && viewMode === 'general' && (
        <div
          role="alert"
          className="rounded-xl border border-guindo-700/30 dark:border-guindo-600/60 bg-guindo-50 dark:bg-guindo-950/60 px-4 py-3 text-xs font-semibold text-guindo-900 dark:text-guindo-100 flex items-center justify-between gap-3"
        >
          <span className="inline-flex items-center gap-2">
            <AlertCircle className="h-4 w-4 shrink-0" />
            <span>{activeError}</span>
          </span>
          <button
            type="button"
            onClick={clearErrors}
            aria-label="Cerrar error"
            className="p-1 rounded-md hover:bg-black/5 dark:hover:bg-white/10 cursor-pointer"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        </div>
      )}

      {viewMode === 'comparar' && <EstadisticasComparativaPanel />}

      {viewMode === 'buscar' && <EstadisticasBuscadorPanel />}

      {viewMode === 'general' && (
        <>
          <EstadisticasFiltersBar />

          <div className="space-y-2">
            <div className="flex items-center justify-between gap-2 px-1">
              <span className="text-[11px] font-semibold uppercase tracking-wider text-gris-600 dark:text-dark-muted">
                Totales acumulados — haz clic en un indicador para enfocar las gráficas
              </span>
              <span className="text-[11px] font-semibold text-guindo-900 dark:text-dorado-300">
                Métrica activa: {metricaConfig.label} ({metricaConfig.unit})
              </span>
            </div>
            <EstadisticasKpiGrid />
          </div>

          <EstadisticasSeriesChart />

          <div className="grid grid-cols-1 xl:grid-cols-12 gap-5">
            <div className="xl:col-span-7">
              <EstadisticasCategoriaChart />
            </div>
            <div className="xl:col-span-5">
              <EstadisticasActividadChart />
            </div>
          </div>
        </>
      )}
    </div>
  )
}

export function EstadisticasView() {
  return (
    <EstadisticasProvider>
      <EstadisticasDashboardContent />
    </EstadisticasProvider>
  )
}
