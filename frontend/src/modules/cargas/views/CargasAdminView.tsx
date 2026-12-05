import {
  AlertCircle,
  AlertTriangle,
  Calendar,
  Check,
  CheckCircle2,
  Clock,
  Database,
  FileSpreadsheet,
  Layers,
  Loader2,
  RefreshCw,
  Scale,
  Search,
  Send,
  Trash2,
  UploadCloud,
  User,
  X,
} from 'lucide-react'
import { useState } from 'react'
import { Link } from 'react-router-dom'
import { useCargasController } from '../hooks/useCargasController'
import {
  formatFechaCarga,
  formatPeriodoCarga,
  type CargaMensualAdminDto,
} from '../models/carga.model'
import { DeleteCargaModal } from './DeleteCargaModal'
import { SolicitarEliminacionModal } from './SolicitarEliminacionModal'

export function CargasAdminView() {
  const {
    state,
    isDesarrollador,
    isCapturador,
    availableYears,
    filteredCargas,
    pendingSolicitudes,
    summary,
    loadCargas,
    deleteCarga,
    solicitarEliminacion,
    aprobarSolicitud,
    rechazarSolicitud,
    setYearFilter,
    setSearchTerm,
    clearFeedback,
  } = useCargasController()

  const [pendingDelete, setPendingDelete] =
    useState<CargaMensualAdminDto | null>(null)
  const [pendingRequest, setPendingRequest] =
    useState<CargaMensualAdminDto | null>(null)

  const handleConfirmDelete = async () => {
    if (!pendingDelete) return
    const ok = await deleteCarga(pendingDelete)
    if (ok) {
      setPendingDelete(null)
    }
  }

  const handleOpenRequest = (carga: CargaMensualAdminDto) => {
    clearFeedback()
    setPendingRequest(carga)
  }

  const handleCloseRequest = () => {
    clearFeedback()
    setPendingRequest(null)
  }

  const handleConfirmRequest = async (motivo: string) => {
    if (!pendingRequest) return
    const ok = await solicitarEliminacion(pendingRequest, motivo)
    if (ok) {
      setPendingRequest(null)
    }
  }

  return (
    <div className="space-y-4 sm:space-y-5">
      <section className="bg-blanco dark:bg-dark-surface rounded-2xl border border-gris-200 dark:border-dark-border shadow-sm overflow-hidden transition-colors duration-200">
        <div className="h-1.5 bg-gradient-to-r from-guindo-900 via-dorado-500 to-guindo-900 dark:from-guindo-700 dark:via-dorado-400/80 dark:to-guindo-700" />

        <div className="p-4 sm:p-6 space-y-4 sm:space-y-5">
          <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3.5 sm:gap-4">
            <div className="flex items-start gap-3 sm:gap-3.5">
              <div className="h-10 w-10 sm:h-11 sm:w-11 rounded-xl bg-guindo-100 dark:bg-guindo-900/50 text-guindo-900 dark:text-dorado-300 border border-guindo-900/15 dark:border-guindo-700/60 flex items-center justify-center shrink-0">
                <Database className="h-5 w-5" />
              </div>
              <div className="min-w-0">
                <span className="text-[10px] sm:text-[11px] font-semibold uppercase tracking-[0.14em] sm:tracking-[0.16em] text-dorado-700 dark:text-dorado-300">
                  {isCapturador
                    ? 'Tus cargas recientes (últimos 30 días)'
                    : 'Historial y mantenimiento de periodos'}
                </span>
                <h1 className="text-lg sm:text-2xl font-bold text-gris-900 dark:text-dark-text leading-tight">
                  {isCapturador
                    ? 'Mis Cargas Mensuales Recientes'
                    : 'Administración de Cargas Mensuales'}
                </h1>
                <p className="hidden sm:block text-xs sm:text-sm text-gris-500 dark:text-dark-muted mt-0.5">
                  {isCapturador
                    ? 'Consulta únicamente los archivos que subiste en los últimos 30 días. Si cometiste un error, envía una solicitud de eliminación con motivo para revisión del Desarrollador.'
                    : 'Revisa los archivos mensuales registrados, atiende solicitudes de eliminación de capturadores y elimina periodos erróneos sin entrar a la base de datos.'}
                </p>
              </div>
            </div>

            <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2 shrink-0">
              <button
                type="button"
                disabled={state.isLoading}
                onClick={() => void loadCargas()}
                className="inline-flex items-center justify-center gap-1.5 rounded-lg border border-gris-300 dark:border-dark-border bg-blanco dark:bg-dark-elevated px-3.5 py-2.5 sm:py-2 text-xs font-semibold text-gris-700 dark:text-dark-text hover:border-dorado-500 hover:text-guindo-900 dark:hover:text-dorado-300 transition-colors disabled:opacity-60 cursor-pointer"
              >
                <RefreshCw
                  className={`h-3.5 w-3.5 ${state.isLoading ? 'animate-spin' : ''}`}
                />
                <span>Actualizar</span>
              </button>

              <Link
                to="/reportes"
                className="inline-flex items-center justify-center gap-2 rounded-lg bg-guindo-900 hover:bg-guindo-800 dark:bg-guindo-700 dark:hover:bg-guindo-600 text-blanco px-4 py-2.5 sm:py-2 text-xs font-semibold shadow-sm transition-colors"
              >
                <UploadCloud className="h-4 w-4" />
                <span>Subir nuevo Excel</span>
              </Link>
            </div>
          </div>

          <div className="grid grid-cols-2 lg:grid-cols-4 gap-2.5 sm:gap-3">
            <div className="rounded-xl bg-gris-100/80 dark:bg-dark-canvas/60 border border-gris-200 dark:border-dark-border px-3.5 sm:px-4 py-3 flex items-center justify-between gap-2">
              <div className="min-w-0">
                <span className="block text-[10px] sm:text-[11px] font-medium text-gris-500 dark:text-dark-muted truncate">
                  {isCapturador ? 'Mis cargas recientes' : 'Cargas mensuales'}
                </span>
                <span className="text-lg sm:text-xl font-bold tabular-nums text-gris-900 dark:text-dark-text">
                  {summary.totalCargas.toLocaleString('es-MX')}
                </span>
              </div>
              <Calendar className="h-5 w-5 text-guindo-900 dark:text-dorado-300 shrink-0" />
            </div>

            <div className="rounded-xl bg-gris-100/80 dark:bg-dark-canvas/60 border border-gris-200 dark:border-dark-border px-3.5 sm:px-4 py-3 flex items-center justify-between gap-2">
              <div className="min-w-0">
                <span className="block text-[10px] sm:text-[11px] font-medium text-gris-500 dark:text-dark-muted truncate">
                  Total registros
                </span>
                <span className="text-lg sm:text-xl font-bold tabular-nums text-gris-900 dark:text-dark-text">
                  {summary.totalRegistros.toLocaleString('es-MX')}
                </span>
              </div>
              <FileSpreadsheet className="h-5 w-5 text-dorado-700 dark:text-dorado-300 shrink-0" />
            </div>

            <div className="rounded-xl bg-gris-100/80 dark:bg-dark-canvas/60 border border-gris-200 dark:border-dark-border px-3.5 sm:px-4 py-3 flex items-center justify-between gap-2">
              <div className="min-w-0">
                <span className="block text-[10px] sm:text-[11px] font-medium text-gris-500 dark:text-dark-muted truncate">
                  {summary.solicitudesPendientes > 0
                    ? 'Solicitudes pendientes'
                    : 'Años cubiertos'}
                </span>
                <span className="text-lg sm:text-xl font-bold tabular-nums text-gris-900 dark:text-dark-text">
                  {summary.solicitudesPendientes > 0
                    ? summary.solicitudesPendientes
                    : summary.aniosCubiertos}
                </span>
              </div>
              {summary.solicitudesPendientes > 0 ? (
                <Clock className="h-5 w-5 text-dorado-700 dark:text-dorado-300 shrink-0" />
              ) : (
                <Layers className="h-5 w-5 text-gris-500 dark:text-dark-muted/80 shrink-0" />
              )}
            </div>

            <div className="rounded-xl bg-guindo-50 dark:bg-guindo-900/35 border border-guindo-900/15 dark:border-guindo-700/60 px-3.5 sm:px-4 py-3 flex items-center justify-between gap-2">
              <div className="min-w-0">
                <span className="block text-[10px] sm:text-[11px] font-medium text-guindo-900 dark:text-dorado-300 truncate">
                  Peso total cargado
                </span>
                <span className="text-base sm:text-lg font-bold tabular-nums text-gris-900 dark:text-dark-text">
                  {summary.totalKg.toLocaleString('es-MX', {
                    maximumFractionDigits: 1,
                  })}{' '}
                  <span className="text-xs font-semibold text-guindo-900 dark:text-dorado-300">
                    kg
                  </span>
                </span>
              </div>
              <Scale className="h-5 w-5 text-guindo-900 dark:text-dorado-300 shrink-0" />
            </div>
          </div>
        </div>
      </section>

      {(state.feedback || state.error) && (
        <div
          role={state.error ? 'alert' : 'status'}
          className={`rounded-xl border px-4 py-3 text-xs font-semibold flex items-center justify-between gap-3 ${
            state.error
              ? 'border-guindo-700/30 dark:border-guindo-600/60 bg-guindo-50 dark:bg-guindo-950/60 text-guindo-900 dark:text-guindo-100'
              : 'border-dorado-500/45 bg-dorado-100/60 dark:bg-dorado-500/15 text-dorado-700 dark:text-dorado-300'
          }`}
        >
          <span className="inline-flex items-center gap-2">
            {state.error ? (
              <AlertCircle className="h-4 w-4 shrink-0" />
            ) : (
              <CheckCircle2 className="h-4 w-4 shrink-0" />
            )}
            <span>{state.error ?? state.feedback}</span>
          </span>
          <div className="flex items-center gap-1.5 shrink-0">
            {state.error && (
              <button
                type="button"
                onClick={() => {
                  clearFeedback()
                  void loadCargas()
                }}
                className="inline-flex items-center gap-1 rounded-lg border border-guindo-700/35 dark:border-guindo-500/60 bg-blanco dark:bg-dark-surface px-2.5 py-1 text-[11px] font-semibold text-guindo-900 dark:text-guindo-100 hover:bg-guindo-100 dark:hover:bg-guindo-900/50 cursor-pointer"
              >
                <RefreshCw className="h-3 w-3" />
                <span>Reintentar</span>
              </button>
            )}
            <button
              type="button"
              onClick={clearFeedback}
              aria-label="Cerrar aviso"
              className="p-1 rounded-md hover:bg-black/5 dark:hover:bg-white/10 cursor-pointer shrink-0"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>
      )}

      {/* Panel de revisión de solicitudes pendientes (solo Desarrollador) */}
      {isDesarrollador && pendingSolicitudes.length > 0 && (
        <section className="rounded-2xl border border-dorado-500/50 bg-dorado-100/45 dark:bg-dorado-500/10 p-4 sm:p-5 space-y-3">
          <div className="flex items-center gap-2">
            <AlertTriangle className="h-4.5 w-4.5 text-dorado-700 dark:text-dorado-300 shrink-0" />
            <h2 className="text-sm font-bold text-gris-900 dark:text-dark-text">
              Solicitudes de eliminación pendientes ({pendingSolicitudes.length})
            </h2>
          </div>

          <div className="space-y-2.5">
            {pendingSolicitudes.map((sol) => {
              const isBusy = state.resolvingSolicitudId === sol.id
              return (
                <div
                  key={sol.id}
                  className="rounded-xl bg-blanco dark:bg-dark-surface border border-dorado-500/35 dark:border-dark-border p-3.5 flex flex-col lg:flex-row lg:items-center justify-between gap-3"
                >
                  <div className="space-y-1 min-w-0">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="px-2 py-0.5 rounded-md text-[11px] font-bold bg-guindo-100 dark:bg-guindo-900/50 text-guindo-900 dark:text-dorado-300">
                        {formatPeriodoCarga(sol.mes, sol.anio)}
                      </span>
                      <span className="text-xs font-semibold text-gris-900 dark:text-dark-text truncate">
                        {sol.nombreArchivo}
                      </span>
                      <span className="text-[11px] text-gris-500 dark:text-dark-muted">
                        · Solicitado por <strong>{sol.usuarioNombre}</strong> (
                        {formatFechaCarga(sol.creadoEn)})
                      </span>
                    </div>
                    <p className="text-xs text-gris-700 dark:text-dark-muted">
                      <strong className="text-gris-900 dark:text-dark-text">
                        Motivo:
                      </strong>{' '}
                      {sol.motivo}
                    </p>
                  </div>

                  <div className="flex items-center gap-2 shrink-0">
                    <button
                      type="button"
                      disabled={isBusy}
                      onClick={() => void rechazarSolicitud(sol)}
                      className="inline-flex items-center gap-1.5 rounded-lg border border-gris-300 dark:border-dark-border bg-blanco dark:bg-dark-elevated px-3 py-1.5 text-xs font-semibold text-gris-700 dark:text-dark-text hover:bg-gris-100 dark:hover:bg-dark-canvas cursor-pointer disabled:opacity-60"
                    >
                      <X className="h-3.5 w-3.5" />
                      <span>Rechazar</span>
                    </button>
                    <button
                      type="button"
                      disabled={isBusy}
                      onClick={() => void aprobarSolicitud(sol)}
                      className="inline-flex items-center gap-1.5 rounded-lg bg-guindo-900 hover:bg-guindo-800 dark:bg-guindo-700 dark:hover:bg-guindo-600 text-blanco px-3 py-1.5 text-xs font-semibold cursor-pointer disabled:opacity-60"
                    >
                      {isBusy ? (
                        <Loader2 className="h-3.5 w-3.5 animate-spin" />
                      ) : (
                        <Check className="h-3.5 w-3.5" />
                      )}
                      <span>Aprobar y eliminar</span>
                    </button>
                  </div>
                </div>
              )
            })}
          </div>
        </section>
      )}

      <section className="bg-blanco dark:bg-dark-surface rounded-2xl border border-gris-200 dark:border-dark-border shadow-sm overflow-hidden transition-colors duration-200">
        <div className="px-4 sm:px-5 py-3.5 sm:py-4 border-b border-gris-200 dark:border-dark-border flex flex-col lg:flex-row lg:items-center justify-between gap-3">
          <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-0.5">
            <button
              type="button"
              onClick={() => setYearFilter('ALL')}
              className={`px-3.5 py-1.5 rounded-full text-xs font-semibold whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                state.yearFilter === 'ALL'
                  ? 'bg-guindo-900 dark:bg-guindo-700 text-blanco shadow-xs'
                  : 'bg-gris-100 dark:bg-dark-elevated text-gris-700 dark:text-dark-muted hover:text-guindo-900 dark:hover:text-dark-text'
              }`}
            >
              Todos los años
            </button>
            {availableYears.map((anio) => (
              <button
                key={anio}
                type="button"
                onClick={() => setYearFilter(anio)}
                className={`px-3.5 py-1.5 rounded-full text-xs font-semibold tabular-nums whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                  state.yearFilter === anio
                    ? 'bg-guindo-900 dark:bg-guindo-700 text-blanco shadow-xs'
                    : 'bg-gris-100 dark:bg-dark-elevated text-gris-700 dark:text-dark-muted hover:text-guindo-900 dark:hover:text-dark-text'
                }`}
              >
                {anio}
              </button>
            ))}
          </div>

          <div className="relative w-full lg:w-72">
            <Search className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-gris-500 dark:text-dark-muted" />
            <input
              type="text"
              value={state.searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              placeholder="Buscar por archivo, mes o usuario..."
              className="w-full rounded-lg border border-gris-300 dark:border-dark-border bg-blanco dark:bg-dark-canvas pl-8 pr-8 py-2 sm:py-1.5 text-base sm:text-xs text-gris-900 dark:text-dark-text placeholder:text-gris-500/70 focus:outline-none focus:border-guindo-900 dark:focus:border-dorado-400"
            />
            {state.searchTerm && (
              <button
                type="button"
                onClick={() => setSearchTerm('')}
                aria-label="Limpiar búsqueda"
                className="absolute right-2 top-1/2 -translate-y-1/2 p-1 rounded text-gris-500 hover:text-gris-900 dark:text-dark-muted dark:hover:text-dark-text cursor-pointer"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            )}
          </div>
        </div>

        {/* Vista móvil en tarjetas */}
        <div className="md:hidden divide-y divide-gris-200/80 dark:divide-dark-border/70">
          {state.isLoading ? (
            <div className="py-12 text-center text-sm text-gris-500 dark:text-dark-muted">
              <span className="inline-flex items-center gap-2">
                <Loader2 className="h-4 w-4 animate-spin text-guindo-900 dark:text-dorado-300" />
                <span>Cargando historial de cargas...</span>
              </span>
            </div>
          ) : filteredCargas.length === 0 ? (
            <div className="py-12 px-4 text-center text-sm text-gris-500 dark:text-dark-muted">
              {isCapturador
                ? 'No tienes cargas registradas en los últimos 30 días.'
                : 'No se encontraron cargas mensuales con los filtros seleccionados.'}
            </div>
          ) : (
            filteredCargas.map((carga) => {
              const isDeleting = state.deletingCargaId === carga.id
              const hasPending = Boolean(carga.solicitudPendiente)
              return (
                <article key={carga.id} className="p-4 space-y-3 text-xs">
                  <div className="flex items-start justify-between gap-2">
                    <div className="space-y-1 min-w-0">
                      <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-md bg-guindo-100 dark:bg-guindo-900/50 text-guindo-900 dark:text-dorado-300 font-bold">
                        <Calendar className="h-3 w-3" />
                        <span>{formatPeriodoCarga(carga.mes, carga.anio)}</span>
                      </span>
                      <p className="font-semibold text-gris-900 dark:text-dark-text break-words">
                        {carga.nombreArchivo}
                      </p>
                    </div>
                    <span className="text-[10px] font-mono text-gris-500 dark:text-dark-muted shrink-0">
                      #{carga.id}
                    </span>
                  </div>

                  <div className="grid grid-cols-3 gap-2 rounded-xl bg-gris-100/75 dark:bg-dark-canvas/55 border border-gris-200 dark:border-dark-border p-2.5 text-center tabular-nums">
                    <div>
                      <span className="block text-[9px] uppercase font-semibold text-gris-500 dark:text-dark-muted">
                        Registros
                      </span>
                      <span className="font-bold text-gris-900 dark:text-dark-text">
                        {carga.totalRegistros.toLocaleString('es-MX')}
                      </span>
                    </div>
                    <div>
                      <span className="block text-[9px] uppercase font-semibold text-gris-500 dark:text-dark-muted">
                        Volumen
                      </span>
                      <span className="font-semibold text-gris-900 dark:text-dark-text">
                        {(carga.totalM3 ?? 0).toLocaleString('es-MX', {
                          maximumFractionDigits: 1,
                        })}{' '}
                        m³
                      </span>
                    </div>
                    <div>
                      <span className="block text-[9px] uppercase font-semibold text-guindo-900 dark:text-dorado-300">
                        Peso
                      </span>
                      <span className="font-bold text-guindo-900 dark:text-dorado-300">
                        {(carga.totalKg ?? 0).toLocaleString('es-MX', {
                          maximumFractionDigits: 1,
                        })}{' '}
                        kg
                      </span>
                    </div>
                  </div>

                  <div className="flex items-center justify-between gap-2 text-[11px] text-gris-500 dark:text-dark-muted">
                    <span className="inline-flex items-center gap-1 truncate">
                      <User className="h-3 w-3 shrink-0" />
                      <span className="truncate">
                        {carga.usuarioNombre || `Usuario #${carga.usuarioId}`}
                      </span>
                    </span>
                    <span className="shrink-0 tabular-nums">
                      {formatFechaCarga(carga.fechaCarga)}
                    </span>
                  </div>

                  {carga.solicitudPendiente && (
                    <div className="rounded-lg bg-dorado-100/60 dark:bg-dorado-500/15 border border-dorado-500/40 px-3 py-2 text-[11px] text-dorado-700 dark:text-dorado-300">
                      <strong className="inline-flex items-center gap-1">
                        <Clock className="h-3 w-3" />
                        Solicitud de eliminación pendiente:
                      </strong>{' '}
                      {carga.solicitudPendiente.motivo}
                    </div>
                  )}

                  {isDesarrollador ? (
                    <button
                      type="button"
                      disabled={isDeleting}
                      onClick={() => setPendingDelete(carga)}
                      className="w-full inline-flex items-center justify-center gap-1.5 rounded-lg border border-gris-300 dark:border-dark-border bg-blanco dark:bg-dark-elevated px-3 py-2 text-xs font-semibold text-guindo-900 dark:text-guindo-100 hover:border-guindo-800 hover:bg-guindo-50 dark:hover:bg-guindo-950/60 transition-colors disabled:opacity-60 cursor-pointer"
                    >
                      {isDeleting ? (
                        <Loader2 className="h-3.5 w-3.5 animate-spin" />
                      ) : (
                        <Trash2 className="h-3.5 w-3.5" />
                      )}
                      <span>Eliminar carga</span>
                    </button>
                  ) : (
                    <button
                      type="button"
                      disabled={hasPending}
                      onClick={() => handleOpenRequest(carga)}
                      className="w-full inline-flex items-center justify-center gap-1.5 rounded-lg border border-dorado-500/50 bg-dorado-100/40 dark:bg-dorado-500/15 px-3 py-2 text-xs font-semibold text-dorado-700 dark:text-dorado-300 hover:bg-dorado-100 dark:hover:bg-dorado-500/25 transition-colors disabled:opacity-60 cursor-pointer"
                    >
                      {hasPending ? (
                        <>
                          <Clock className="h-3.5 w-3.5" />
                          <span>Solicitud en revisión</span>
                        </>
                      ) : (
                        <>
                          <Send className="h-3.5 w-3.5" />
                          <span>Solicitar eliminación</span>
                        </>
                      )}
                    </button>
                  )}
                </article>
              )
            })
          )}
        </div>

        {/* Vista escritorio en tabla */}
        <div className="hidden md:block overflow-x-auto">
          <table className="w-full text-left border-collapse min-w-[860px]">
            <thead>
              <tr className="bg-gris-100/90 dark:bg-dark-elevated/90 text-[10px] font-bold uppercase tracking-wider text-gris-700 dark:text-dorado-300/90 border-b border-gris-200 dark:border-dark-border">
                <th className="py-3 px-5">Periodo</th>
                <th className="py-3 px-4">Archivo cargado</th>
                <th className="py-3 px-4">Cargado por</th>
                <th className="py-3 px-4">Fecha de carga</th>
                <th className="py-3 px-3 text-right">Registros</th>
                <th className="py-3 px-3 text-right">m³</th>
                <th className="py-3 px-4 text-right">Peso (kg)</th>
                <th className="py-3 px-5 text-right">Acciones</th>
              </tr>
            </thead>

            <tbody className="divide-y divide-gris-200/80 dark:divide-dark-border/70 text-xs">
              {state.isLoading ? (
                <tr>
                  <td
                    colSpan={8}
                    className="py-12 text-center text-sm text-gris-500 dark:text-dark-muted"
                  >
                    <span className="inline-flex items-center gap-2">
                      <Loader2 className="h-4 w-4 animate-spin text-guindo-900 dark:text-dorado-300" />
                      <span>Cargando historial de cargas...</span>
                    </span>
                  </td>
                </tr>
              ) : filteredCargas.length === 0 ? (
                <tr>
                  <td
                    colSpan={8}
                    className="py-12 text-center text-sm text-gris-500 dark:text-dark-muted"
                  >
                    {isCapturador
                      ? 'No tienes cargas registradas en los últimos 30 días.'
                      : 'No se encontraron cargas mensuales con los filtros seleccionados.'}
                  </td>
                </tr>
              ) : (
                filteredCargas.map((carga) => {
                  const isDeleting = state.deletingCargaId === carga.id
                  const hasPending = Boolean(carga.solicitudPendiente)
                  return (
                    <tr
                      key={carga.id}
                      className="transition-colors hover:bg-guindo-50/40 dark:hover:bg-dark-elevated/50"
                    >
                      <td className="py-3.5 px-5 whitespace-nowrap">
                        <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md bg-guindo-100 dark:bg-guindo-900/50 text-guindo-900 dark:text-dorado-300 font-semibold">
                          <Calendar className="h-3 w-3" />
                          <span>{formatPeriodoCarga(carga.mes, carga.anio)}</span>
                        </span>
                        <span className="block text-[10px] font-mono text-gris-500 dark:text-dark-muted mt-1 pl-1">
                          Carga #{carga.id}
                        </span>
                      </td>

                      <td className="py-3.5 px-4 max-w-[300px]">
                        <div className="flex items-center gap-2 min-w-0">
                          <FileSpreadsheet className="h-4 w-4 text-guindo-900/80 dark:text-dorado-300/85 shrink-0" />
                          <span
                            title={carga.nombreArchivo}
                            className="font-semibold text-gris-900 dark:text-dark-text truncate"
                          >
                            {carga.nombreArchivo}
                          </span>
                        </div>
                        {carga.solicitudPendiente && (
                          <span className="mt-1 inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-semibold bg-dorado-100/80 dark:bg-dorado-500/20 text-dorado-700 dark:text-dorado-300">
                            <Clock className="h-2.5 w-2.5" />
                            Eliminación solicitada
                          </span>
                        )}
                      </td>

                      <td className="py-3.5 px-4 whitespace-nowrap text-gris-700 dark:text-dark-muted">
                        {carga.usuarioNombre || `Usuario #${carga.usuarioId}`}
                      </td>

                      <td className="py-3.5 px-4 whitespace-nowrap tabular-nums text-gris-700 dark:text-dark-muted">
                        {formatFechaCarga(carga.fechaCarga)}
                      </td>

                      <td className="py-3.5 px-3 text-right whitespace-nowrap tabular-nums font-semibold text-gris-900 dark:text-dark-text">
                        {carga.totalRegistros.toLocaleString('es-MX')}
                      </td>

                      <td className="py-3.5 px-3 text-right whitespace-nowrap tabular-nums text-gris-700 dark:text-dark-muted">
                        {(carga.totalM3 ?? 0).toLocaleString('es-MX', {
                          maximumFractionDigits: 1,
                        })}
                      </td>

                      <td className="py-3.5 px-4 text-right whitespace-nowrap tabular-nums font-bold text-guindo-900 dark:text-dorado-300">
                        {(carga.totalKg ?? 0).toLocaleString('es-MX', {
                          maximumFractionDigits: 1,
                        })}
                      </td>

                      <td className="py-3.5 px-5 text-right whitespace-nowrap">
                        {isDesarrollador ? (
                          <button
                            type="button"
                            disabled={isDeleting}
                            onClick={() => setPendingDelete(carga)}
                            className="inline-flex items-center gap-1.5 rounded-lg border border-gris-300 dark:border-dark-border bg-blanco dark:bg-dark-elevated px-3 py-1.5 text-xs font-semibold text-gris-700 dark:text-dark-text hover:border-guindo-800 hover:text-guindo-900 hover:bg-guindo-50 dark:hover:bg-guindo-950/60 dark:hover:text-guindo-100 transition-colors disabled:opacity-60 cursor-pointer"
                          >
                            {isDeleting ? (
                              <Loader2 className="h-3.5 w-3.5 animate-spin" />
                            ) : (
                              <Trash2 className="h-3.5 w-3.5" />
                            )}
                            <span>Eliminar</span>
                          </button>
                        ) : (
                          <button
                            type="button"
                            disabled={hasPending}
                            onClick={() => handleOpenRequest(carga)}
                            className="inline-flex items-center gap-1.5 rounded-lg border border-dorado-500/50 bg-dorado-100/40 dark:bg-dorado-500/15 px-3 py-1.5 text-xs font-semibold text-dorado-700 dark:text-dorado-300 hover:bg-dorado-100 dark:hover:bg-dorado-500/25 transition-colors disabled:opacity-60 cursor-pointer"
                          >
                            {hasPending ? (
                              <>
                                <Clock className="h-3.5 w-3.5" />
                                <span>En revisión</span>
                              </>
                            ) : (
                              <>
                                <Send className="h-3.5 w-3.5" />
                                <span>Solicitar eliminación</span>
                              </>
                            )}
                          </button>
                        )}
                      </td>
                    </tr>
                  )
                })
              )}
            </tbody>
          </table>
        </div>
      </section>

      {pendingDelete && isDesarrollador && (
        <DeleteCargaModal
          carga={pendingDelete}
          isDeleting={state.deletingCargaId === pendingDelete.id}
          onConfirm={handleConfirmDelete}
          onClose={() => setPendingDelete(null)}
        />
      )}

      {pendingRequest && isCapturador && (
        <SolicitarEliminacionModal
          carga={pendingRequest}
          error={state.error}
          isSubmitting={state.submittingSolicitudCargaId === pendingRequest.id}
          error={state.error}
          onConfirm={handleConfirmRequest}
          onClose={handleCloseRequest}
        />
      )}
    </div>
  )
}
