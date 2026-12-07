import {
  AlertCircle,
  BarChart3,
  Clock,
  FileSpreadsheet,
  FileText,
  GitCompareArrows,
  Loader2,
  Lock,
  RefreshCw,
  Search,
  Sparkles,
  X,
} from 'lucide-react'
import { useMemo, useState } from 'react'
import { useAuthController } from '../../auth/hooks/useAuthController'
import { USER_ROLES } from '../../auth/models/auth.model'
import { useSlidingIndicator } from '../../core/hooks/useSlidingIndicator'
import { EstadisticasProvider } from '../context/EstadisticasProvider'
import { useEstadisticasController } from '../hooks/useEstadisticasController'
import { getMetricaConfig } from '../models/estadisticas.model'
import { estadisticasService } from '../services/estadisticas.service'
import {
  areFiltrosEqual,
  buildExecutiveSummaryText,
  computeEffectiveFiltrosForUser,
  describePeriodoHumano,
} from '../utils/estadisticasResumenTexto'
import { exportEstadisticasPdf } from '../utils/pdfReportExport'
import { EstadisticasActividadChart } from './EstadisticasActividadChart'
import { EstadisticasBuscadorPanel } from './EstadisticasBuscadorPanel'
import { EstadisticasCategoriaChart } from './EstadisticasCategoriaChart'
import { EstadisticasComparativaPanel } from './EstadisticasComparativaPanel'
import { EstadisticasFiltersBar } from './EstadisticasFiltersBar'
import { EstadisticasKpiGrid } from './EstadisticasKpiGrid'
import { EstadisticasSeriesChart } from './EstadisticasSeriesChart'

type DashboardViewMode = 'general' | 'comparar' | 'buscar'

const DASHBOARD_TABS: readonly {
  id: DashboardViewMode
  label: string
  shortLabel: string
  icon: typeof BarChart3
}[] = [
  { id: 'general', label: 'Resumen general', shortLabel: 'Resumen', icon: BarChart3 },
  { id: 'comparar', label: 'Comparar periodos', shortLabel: 'Comparar', icon: GitCompareArrows },
  { id: 'buscar', label: 'Buscar ubicación / folio', shortLabel: 'Buscar', icon: Search },
] as const

function EstadisticasDashboardContent() {
  const { state: authState } = useAuthController()
  const { state, refreshDashboard, clearErrors } = useEstadisticasController()
  const [viewMode, setViewMode] = useState<DashboardViewMode>('general')

  const usuarioActual = authState.usuario
  const isAnalistaConRestricciones =
    usuarioActual?.rol === USER_ROLES.ANALISTA &&
    Boolean(
      (usuarioActual.categoriasPermitidasIds &&
        usuarioActual.categoriasPermitidasIds.length > 0) ||
        usuarioActual.fechaInicioPermitida ||
        usuarioActual.fechaFinPermitida,
    )

  const analistaScopeLabel = (() => {
    if (!isAnalistaConRestricciones || !usuarioActual) return null
    const parts: string[] = []
    if (
      usuarioActual.categoriasPermitidasIds &&
      usuarioActual.categoriasPermitidasIds.length > 0
    ) {
      const nombres = state.categorias
        .filter((c) => usuarioActual.categoriasPermitidasIds?.includes(c.id))
        .map((c) => c.nombre)
      parts.push(
        nombres.length > 0
          ? `Categorías: ${nombres.join(', ')}`
          : `${usuarioActual.categoriasPermitidasIds.length} categoría(s) permitida(s)`,
      )
    }
    if (usuarioActual.fechaInicioPermitida && usuarioActual.fechaFinPermitida) {
      parts.push(
        `Fechas: ${usuarioActual.fechaInicioPermitida} a ${usuarioActual.fechaFinPermitida}`,
      )
    } else if (usuarioActual.fechaInicioPermitida) {
      parts.push(`Desde ${usuarioActual.fechaInicioPermitida}`)
    } else if (usuarioActual.fechaFinPermitida) {
      parts.push(`Hasta ${usuarioActual.fechaFinPermitida}`)
    }
    return parts.join(' · ')
  })()
  const [isExportingExcel, setIsExportingExcel] = useState(false)
  const [isExportingPdf, setIsExportingPdf] = useState(false)
  const [exportError, setExportError] = useState<string | null>(null)

  const areFiltrosSynced = useMemo(
    () =>
      state.filtrosCargados !== null &&
      areFiltrosEqual(state.filtros, state.filtrosCargados),
    [state.filtros, state.filtrosCargados],
  )

  const effectiveFiltrosForLoaded = useMemo(
    () =>
      computeEffectiveFiltrosForUser(
        state.filtrosCargados ?? state.filtros,
        usuarioActual,
      ),
    [state.filtrosCargados, state.filtros, usuarioActual],
  )

  const executiveSummary = useMemo(() => {
    if (!state.estadisticas) return null
    return buildExecutiveSummaryText(state.estadisticas, effectiveFiltrosForLoaded)
  }, [state.estadisticas, effectiveFiltrosForLoaded])

  const periodoHumano = describePeriodoHumano(effectiveFiltrosForLoaded)

  const handleExportPdf = async () => {
    if (!state.estadisticas || state.isLoadingDashboard || !areFiltrosSynced) {
      return
    }
    setExportError(null)
    setIsExportingPdf(true)
    try {
      await exportEstadisticasPdf(
        state.estadisticas,
        effectiveFiltrosForLoaded,
        state.metricaActiva,
        analistaScopeLabel,
      )
    } catch (err: unknown) {
      setExportError(
        err instanceof Error
          ? err.message
          : 'No se pudo generar el reporte PDF.',
      )
    } finally {
      setIsExportingPdf(false)
    }
  }

  const {
    containerRef: viewTabsRef,
    registerItem: registerViewTab,
    metrics: viewIndicator,
  } = useSlidingIndicator<DashboardViewMode>(viewMode)

  const activeError = exportError ?? state.errorDashboard ?? state.errorRegistros
  const metricaConfig = getMetricaConfig(state.metricaActiva)

  const handleExportExcel = async () => {
    setExportError(null)
    setIsExportingExcel(true)
    try {
      await estadisticasService.exportarResumenExcel(
        state.filtros,
        state.metricaActiva,
      )
    } catch (err: unknown) {
      setExportError(
        err instanceof Error
          ? err.message
          : 'No se pudo generar el archivo de Excel.',
      )
    } finally {
      setIsExportingExcel(false)
    }
  }

  const handleClearErrors = () => {
    setExportError(null)
    clearErrors()
  }

  return (
    <div className="space-y-4 sm:space-y-5">
      <section className="bg-blanco dark:bg-dark-surface rounded-2xl border border-gris-300 dark:border-dark-border shadow-sm overflow-hidden transition-colors duration-200">
        <div className="h-1.5 bg-gradient-to-r from-guindo-900 via-dorado-500 to-guindo-900 dark:from-guindo-700 dark:via-dorado-400/80 dark:to-guindo-700" />

        <div className="p-4 sm:p-6 flex flex-col lg:flex-row lg:items-center justify-between gap-3.5 sm:gap-4">
          <div className="flex items-start gap-3 sm:gap-3.5">
            <div className="h-10 w-10 sm:h-11 sm:w-11 rounded-xl bg-guindo-100 dark:bg-guindo-900/50 text-guindo-900 dark:text-dorado-300 border border-guindo-900/15 dark:border-guindo-700/60 flex items-center justify-center shrink-0">
              <BarChart3 className="h-5 w-5" />
            </div>
            <div className="min-w-0">
              <span className="text-[10px] sm:text-[11px] font-semibold uppercase tracking-[0.14em] sm:tracking-[0.16em] text-dorado-700 dark:text-dorado-300">
                Tablero de indicadores operativos
              </span>
              <h1 className="text-lg sm:text-2xl font-bold text-gris-900 dark:text-dark-text leading-tight">
                Estadísticas Operativas
              </h1>
              <p className="hidden sm:block text-xs sm:text-sm text-gris-500 dark:text-dark-muted mt-0.5">
                Consulta acumulados de limpieza urbana, compara periodos y busca actividades por ubicación, folio CIGA, oficio o cuadrilla.
              </p>
            </div>
          </div>

          {viewMode === 'general' && (
            <div className="no-print flex items-center justify-between sm:justify-end gap-1.5 sm:gap-2 flex-wrap shrink-0 pt-0.5 lg:pt-0">
              {state.ultimaActualizacion && (
                <span className="hidden sm:inline-flex items-center gap-1.5 text-[11px] font-medium text-gris-500 dark:text-dark-muted tabular-nums mr-1">
                  <Clock className="h-3.5 w-3.5 text-dorado-700 dark:text-dorado-300" />
                  <span>Actualizado {state.ultimaActualizacion}</span>
                </span>
              )}

              <button
                type="button"
                disabled={
                  state.isLoadingDashboard ||
                  isExportingExcel ||
                  (state.estadisticas?.totales.totalRegistros ?? 0) === 0
                }
                onClick={() => void handleExportExcel()}
                title="Descargar libro de Excel (.xlsx) con resumen, gráficas nativas, evolución temporal y detalle de registros"
                className="flex-1 sm:flex-initial inline-flex items-center justify-center gap-1.5 rounded-lg border border-dorado-500/55 bg-dorado-100/55 dark:bg-dorado-500/15 hover:bg-dorado-100 dark:hover:bg-dorado-500/25 text-dorado-700 dark:text-dorado-300 px-3 sm:px-3.5 py-2 text-xs font-semibold transition-colors disabled:opacity-50 cursor-pointer"
              >
                {isExportingExcel ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                ) : (
                  <FileSpreadsheet className="h-3.5 w-3.5" />
                )}
                <span className="sm:hidden">
                  {isExportingExcel ? 'Excel...' : 'Excel'}
                </span>
                <span className="hidden sm:inline">
                  {isExportingExcel ? 'Generando Excel...' : 'Exportar Excel'}
                </span>
              </button>

              <button
                type="button"
                disabled={
                  state.isLoadingDashboard ||
                  !areFiltrosSynced ||
                  isExportingPdf ||
                  !state.estadisticas ||
                  state.estadisticas.totales.totalRegistros === 0
                }
                onClick={() => void handleExportPdf()}
                title="Descargar reporte ejecutivo PDF limpio y listo para imprimir sin gastar tinta"
                className="inline-flex items-center justify-center gap-1.5 rounded-lg border border-gris-300 dark:border-dark-border bg-blanco dark:bg-dark-elevated hover:border-dorado-500 text-gris-800 dark:text-dark-text hover:text-guindo-900 dark:hover:text-dorado-300 px-3 py-2 text-xs font-semibold transition-colors disabled:opacity-50 cursor-pointer"
              >
                {isExportingPdf ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                ) : (
                  <FileText className="h-3.5 w-3.5" />
                )}
                <span>{isExportingPdf ? 'PDF...' : 'PDF'}</span>
              </button>

              <button
                type="button"
                disabled={state.isLoadingDashboard}
                onClick={() => void refreshDashboard()}
                className="flex-1 sm:flex-initial inline-flex items-center justify-center gap-1.5 rounded-lg bg-guindo-900 hover:bg-guindo-800 dark:bg-guindo-700 dark:hover:bg-guindo-600 text-blanco px-3 sm:px-4 py-2 text-xs font-semibold shadow-xs transition-all duration-150 active:scale-[0.98] disabled:opacity-60 cursor-pointer"
              >
                <RefreshCw
                  className={`h-3.5 w-3.5 ${
                    state.isLoadingDashboard ? 'animate-spin' : ''
                  }`}
                />
                <span>Actualizar</span>
              </button>
            </div>
          )}
        </div>

        <div className="no-print px-3 sm:px-6 py-2.5 border-t border-gris-300/80 dark:border-dark-border bg-gris-100/75 dark:bg-dark-canvas/45 flex flex-col sm:flex-row sm:flex-wrap sm:items-center justify-between gap-2 sm:gap-3">
          <div
            ref={viewTabsRef}
            role="tablist"
            aria-label="Secciones del módulo de estadísticas"
            className="relative flex w-full sm:inline-flex sm:w-auto rounded-xl bg-blanco dark:bg-dark-surface p-1 border border-gris-300 dark:border-dark-border shadow-xs gap-0.5"
          >
            {viewIndicator.visible && (
              <span
                aria-hidden="true"
                className={`pointer-events-none absolute top-0 left-0 rounded-lg bg-guindo-900 dark:bg-guindo-700 shadow-xs ${
                  viewIndicator.animated
                    ? 'transition-[transform,width] duration-300 ease-[cubic-bezier(0.22,1,0.36,1)]'
                    : ''
                }`}
                style={{
                  width: `${viewIndicator.width}px`,
                  height: `${viewIndicator.height}px`,
                  transform: `translate3d(${viewIndicator.left}px, ${viewIndicator.top}px, 0)`,
                }}
              />
            )}

            {DASHBOARD_TABS.map((tab) => {
              const Icon = tab.icon
              const isActive = viewMode === tab.id
              return (
                <button
                  key={tab.id}
                  ref={registerViewTab(tab.id)}
                  type="button"
                  role="tab"
                  aria-selected={isActive}
                  onClick={() => setViewMode(tab.id)}
                  className={`relative z-10 flex-1 sm:flex-initial inline-flex items-center justify-center gap-1.5 sm:gap-2 px-2 sm:px-3.5 py-2 sm:py-1.5 rounded-lg text-[11px] sm:text-xs font-semibold transition-colors duration-200 cursor-pointer whitespace-nowrap ${
                    isActive
                      ? 'text-blanco'
                      : 'text-gris-700 dark:text-dark-muted hover:text-guindo-900 dark:hover:text-dark-text'
                  }`}
                >
                  <Icon className="h-3.5 w-3.5 shrink-0" />
                  <span className="sm:hidden">{tab.shortLabel}</span>
                  <span className="hidden sm:inline">{tab.label}</span>
                </button>
              )
            })}
          </div>

          <span className="hidden sm:inline text-[11px] font-medium text-gris-500 dark:text-dark-muted">
            {viewMode === 'general' &&
              'Totales acumulados, evolución temporal adaptable y desglose por categoría.'}
            {viewMode === 'comparar' &&
              'Contrasta meses, semanas o años lado a lado con porcentajes de variación.'}
            {viewMode === 'buscar' &&
              'Localiza actividades por calle, colonia, folio CIGA, oficio o cuadrilla.'}
          </span>
        </div>
      </section>

      {analistaScopeLabel && (
        <div
          role="status"
          className="no-print rounded-xl border border-dorado-500/45 bg-dorado-100/45 dark:bg-dorado-500/10 px-4 py-2.5 text-xs text-dorado-700 dark:text-dorado-300 flex items-center gap-2"
        >
          <Lock className="h-3.5 w-3.5 shrink-0" />
          <span>
            <strong>Alcance de Analista:</strong> {analistaScopeLabel}
          </span>
        </div>
      )}

      {activeError && viewMode === 'general' && (
        <div
          role="alert"
          className="rounded-xl border border-guindo-700/30 dark:border-guindo-600/60 bg-guindo-50 dark:bg-guindo-950/60 px-4 py-3 text-xs font-semibold text-guindo-900 dark:text-guindo-100 flex items-center justify-between gap-3"
        >
          <span className="inline-flex items-center gap-2">
            <AlertCircle className="h-4 w-4 shrink-0" />
            <span>{activeError}</span>
          </span>
          <div className="flex items-center gap-1.5 shrink-0">
            <button
              type="button"
              onClick={() => {
                handleClearErrors()
                void refreshDashboard()
              }}
              className="inline-flex items-center gap-1 rounded-lg border border-guindo-700/35 dark:border-guindo-500/60 bg-blanco dark:bg-dark-surface px-2.5 py-1 text-[11px] font-semibold text-guindo-900 dark:text-guindo-100 hover:bg-guindo-100 dark:hover:bg-guindo-900/50 cursor-pointer"
            >
              <RefreshCw className="h-3 w-3" />
              <span>Reintentar</span>
            </button>
            <button
              type="button"
              onClick={handleClearErrors}
              aria-label="Cerrar error"
              className="p-1 rounded-md hover:bg-black/5 dark:hover:bg-white/10 cursor-pointer"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>
      )}

      {viewMode === 'comparar' && (
        <div key="panel-comparar" className="animate-slu-panel-in">
          <EstadisticasComparativaPanel />
        </div>
      )}

      {viewMode === 'buscar' && (
        <div key="panel-buscar" className="animate-slu-panel-in">
          <EstadisticasBuscadorPanel />
        </div>
      )}

      {viewMode === 'general' && (
        <div key="panel-general" className="animate-slu-panel-in space-y-4 sm:space-y-5">
          <EstadisticasFiltersBar />

          {executiveSummary && (
            <section
              aria-label="Resumen en lenguaje claro"
              className={`rounded-2xl border border-guindo-900/20 dark:border-dorado-400/25 bg-blanco dark:bg-dark-surface px-4 py-3.5 sm:px-5 sm:py-4 shadow-2xs flex items-start gap-3 transition-opacity duration-200 ${
                state.isLoadingDashboard ? 'opacity-70' : 'opacity-100'
              }`}
            >
              <div className="h-8 w-8 rounded-xl bg-guindo-100 dark:bg-guindo-900/50 text-guindo-900 dark:text-dorado-300 flex items-center justify-center shrink-0 mt-0.5">
                <Sparkles className="h-4 w-4" />
              </div>
              <div className="min-w-0 space-y-0.5">
                <span className="block text-[10px] sm:text-[11px] font-bold uppercase tracking-wider text-guindo-900 dark:text-dorado-300">
                  En resumen · {periodoHumano}
                </span>
                <p className="text-xs sm:text-sm text-gris-800 dark:text-dark-text leading-relaxed">
                  {executiveSummary}
                </p>
              </div>
            </section>
          )}

          <div className="space-y-2">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-1 px-1">
              <span className="text-[11px] font-semibold uppercase tracking-wider text-gris-500 dark:text-dark-muted">
                <span className="sm:hidden">Toca un indicador para cambiar las gráficas</span>
                <span className="hidden sm:inline">
                  Resumen de totales — toca cualquier tarjeta para cambiar la gráfica de abajo
                </span>
              </span>
              <span className="text-[11px] font-semibold text-guindo-900 dark:text-dorado-300">
                Mostrando en gráficas: {metricaConfig.label} ({metricaConfig.unit})
              </span>
            </div>
            <EstadisticasKpiGrid />
          </div>

          <EstadisticasSeriesChart />

          <div className="grid grid-cols-1 xl:grid-cols-12 gap-4 sm:gap-5">
            <div className="xl:col-span-7">
              <EstadisticasCategoriaChart />
            </div>
            <div className="xl:col-span-5">
              <EstadisticasActividadChart />
            </div>
          </div>
        </div>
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
