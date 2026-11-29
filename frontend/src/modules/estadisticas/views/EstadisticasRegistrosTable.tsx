import {
  ChevronLeft,
  ChevronRight,
  FileText,
  Loader2,
  MapPin,
  Search,
  TableProperties,
  X,
} from 'lucide-react'
import { useDeferredValue, useMemo, useState } from 'react'
import { useEstadisticasController } from '../hooks/useEstadisticasController'
import {
  ACTIVIDADES_CATALOGO,
  formatFechaCompleta,
  formatNumberEs,
  PAGE_SIZE_OPTIONS,
} from '../models/estadisticas.model'
import { getCategoryBadgeClasses } from './chartTheme'

const ACTIVIDAD_LABEL_MAP: Record<string, string> = Object.fromEntries(
  ACTIVIDADES_CATALOGO.map((item) => [item.clave, item.nombre]),
)

function buildPageNumbers(
  current: number,
  total: number,
): (number | 'ellipsis')[] {
  if (total <= 7) {
    return Array.from({ length: total }, (_, idx) => idx + 1)
  }

  const pages: (number | 'ellipsis')[] = [1]
  const start = Math.max(2, current - 1)
  const end = Math.min(total - 1, current + 1)

  if (start > 2) pages.push('ellipsis')
  for (let p = start; p <= end; p += 1) {
    pages.push(p)
  }
  if (end < total - 1) pages.push('ellipsis')
  pages.push(total)

  return pages
}

export function EstadisticasRegistrosTable() {
  const {
    state,
    totalRegistrosFiltrados,
    totalPaginas,
    tableSectionRef,
    goToPage,
    changePageSize,
  } = useEstadisticasController()

  const [quickSearch, setQuickSearch] = useState('')
  const deferredQuickSearch = useDeferredValue(quickSearch)

  const visibleRegistros = useMemo(() => {
    const query = deferredQuickSearch.trim().toLowerCase()
    if (!query) return state.registros
    return state.registros.filter(
      (reg) =>
        reg.ubicacion.toLowerCase().includes(query) ||
        reg.solicitadoRaw.toLowerCase().includes(query) ||
        (reg.numeroOficio?.toLowerCase().includes(query) ?? false) ||
        reg.categoria.toLowerCase().includes(query) ||
        reg.actividades.some((a) => a.toLowerCase().includes(query)),
    )
  }, [state.registros, deferredQuickSearch])

  const startIndex =
    totalRegistrosFiltrados === 0
      ? 0
      : (state.paginaActual - 1) * state.tamanoPagina + 1
  const endIndex = Math.min(
    state.paginaActual * state.tamanoPagina,
    totalRegistrosFiltrados,
  )

  const pageNumbers = useMemo(
    () => buildPageNumbers(state.paginaActual, totalPaginas),
    [state.paginaActual, totalPaginas],
  )

  const isLoading = state.isLoadingDashboard || state.isLoadingRegistros

  return (
    <section
      ref={tableSectionRef}
      aria-label="Tabla paginada de actividades realizadas"
      className="bg-blanco dark:bg-dark-surface rounded-2xl border border-gris-300 dark:border-dark-border shadow-sm overflow-hidden transition-colors duration-200 scroll-mt-24"
    >
      <div className="px-4 sm:px-5 py-4 border-b border-gris-300 dark:border-dark-border flex flex-col lg:flex-row lg:items-center justify-between gap-3">
        <div className="flex items-start gap-2.5">
          <div className="h-9 w-9 rounded-xl bg-guindo-100 dark:bg-guindo-900/50 text-guindo-900 dark:text-dorado-300 border border-guindo-900/15 dark:border-guindo-700/50 flex items-center justify-center shrink-0">
            <TableProperties className="h-4.5 w-4.5" />
          </div>
          <div>
            <h2 className="text-sm sm:text-base font-bold text-gris-900 dark:text-dark-text">
              Detalle de actividades realizadas
            </h2>
            <p className="text-xs text-gris-500 dark:text-dark-muted tabular-nums">
              {totalRegistrosFiltrados === 0
                ? 'Sin actividades realizadas para los filtros activos'
                : `Mostrando ${formatNumberEs(startIndex, 0)}–${formatNumberEs(endIndex, 0)} de ${formatNumberEs(totalRegistrosFiltrados, 0)} actividades realizadas`}
            </p>
          </div>
        </div>

        <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5">
          <div className="relative sm:min-w-[230px]">
            <Search className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-gris-500 dark:text-dark-muted" />
            <input
              type="text"
              value={quickSearch}
              onChange={(e) => setQuickSearch(e.target.value)}
              placeholder="Buscar ubicación, folio o acción..."
              className="w-full rounded-lg border border-gris-500/45 dark:border-dark-border bg-blanco dark:bg-dark-canvas pl-8 pr-8 py-2 sm:py-1.5 text-base sm:text-xs text-gris-900 dark:text-dark-text placeholder:text-gris-500/80 focus:outline-none focus:border-guindo-900 dark:focus:border-dorado-400"
            />
            {quickSearch && (
              <button
                type="button"
                onClick={() => setQuickSearch('')}
                aria-label="Limpiar búsqueda rápida"
                className="absolute right-2 top-1/2 -translate-y-1/2 p-1 rounded text-gris-500 hover:text-gris-900 dark:text-dark-muted dark:hover:text-dark-text cursor-pointer"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            )}
          </div>

          <div className="flex items-center justify-between sm:justify-start gap-2">
            <label
              htmlFor="estadisticas-page-size"
              className="text-xs font-medium text-gris-700 dark:text-dark-muted whitespace-nowrap"
            >
              Filas:
            </label>
            <select
              id="estadisticas-page-size"
              value={state.tamanoPagina}
              disabled={isLoading}
              onChange={(e) => void changePageSize(Number(e.target.value))}
              className="rounded-lg border border-gris-500/45 dark:border-dark-border bg-blanco dark:bg-dark-canvas px-2.5 py-1.5 text-sm sm:text-xs font-semibold text-gris-800 dark:text-dark-text focus:outline-none focus:border-guindo-900 dark:focus:border-dorado-400"
            >
              {PAGE_SIZE_OPTIONS.map((size) => (
                <option key={size} value={size}>
                  {size}
                </option>
              ))}
            </select>
          </div>
        </div>
      </div>

      {/* Vista móvil en tarjetas */}
      <div className="md:hidden divide-y divide-gris-300/75 dark:divide-dark-border/70">
        {isLoading ? (
          <div className="py-12 text-center text-sm text-gris-500 dark:text-dark-muted">
            <span className="inline-flex items-center gap-2">
              <Loader2 className="h-4 w-4 animate-spin text-guindo-900 dark:text-dorado-300" />
              <span>Cargando actividades realizadas...</span>
            </span>
          </div>
        ) : visibleRegistros.length === 0 ? (
          <div className="py-12 px-4 text-center text-sm text-gris-500 dark:text-dark-muted">
            {quickSearch
              ? 'No hay coincidencias en esta página para el texto buscado.'
              : 'No se encontraron actividades realizadas con los filtros seleccionados.'}
          </div>
        ) : (
          visibleRegistros.map((registro) => (
            <article key={registro.id} className="p-4 space-y-2.5 text-xs">
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0">
                  <span className="block font-bold text-gris-900 dark:text-dark-text tabular-nums">
                    {formatFechaCompleta(registro.fecha)}
                  </span>
                  <span className="block text-[10px] text-gris-500 dark:text-dark-muted font-mono">
                    #{registro.id} · Carga {registro.cargaId}
                  </span>
                </div>

                <div className="flex items-center gap-1.5 shrink-0 flex-wrap justify-end">
                  {registro.noCuadrilla !== null && (
                    <span className="inline-flex items-center px-2 py-0.5 rounded-md text-[10px] font-bold bg-gris-100 dark:bg-dark-elevated text-gris-900 dark:text-dark-text border border-gris-300 dark:border-dark-border tabular-nums">
                      Cuad. {registro.noCuadrilla}
                    </span>
                  )}
                  <span
                    className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-[10px] font-semibold border ${getCategoryBadgeClasses(
                      registro.categoria,
                    )}`}
                  >
                    {registro.categoria}
                  </span>
                </div>
              </div>

              <div className="space-y-1.5">
                <div className="flex items-start gap-1.5">
                  <MapPin className="h-3.5 w-3.5 text-guindo-900/80 dark:text-dorado-300/85 shrink-0 mt-0.5" />
                  <span className="font-semibold text-gris-900 dark:text-dark-text leading-snug break-words">
                    {registro.ubicacion}
                  </span>
                </div>
                <div className="flex items-center gap-2 flex-wrap pl-5 text-[11px] text-gris-500 dark:text-dark-muted">
                  {registro.numeroOficio ? (
                    <span
                      title={registro.solicitadoRaw}
                      className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-dorado-100/80 dark:bg-dorado-500/15 text-dorado-700 dark:text-dorado-300 border border-dorado-500/35 font-mono text-[10px] font-semibold"
                    >
                      <FileText className="h-2.5 w-2.5" />
                      {registro.numeroOficio}
                    </span>
                  ) : (
                    <span className="break-words">{registro.solicitadoRaw}</span>
                  )}
                </div>
              </div>

              {registro.actividades.length > 0 && (
                <div className="flex flex-wrap gap-1">
                  {registro.actividades.map((clave) => (
                    <span
                      key={`${registro.id}-m-${clave}`}
                      title={ACTIVIDAD_LABEL_MAP[clave] ?? clave}
                      className="px-1.5 py-0.5 rounded text-[10px] font-bold bg-gris-100 dark:bg-dark-elevated text-gris-800 dark:text-dark-text border border-gris-200 dark:border-dark-border"
                    >
                      {clave}
                    </span>
                  ))}
                </div>
              )}

              <div className="grid grid-cols-4 gap-1.5 rounded-xl bg-gris-100/75 dark:bg-dark-canvas/55 border border-gris-200 dark:border-dark-border p-2 text-center tabular-nums">
                <div>
                  <span className="block text-[9px] font-semibold uppercase text-gris-500 dark:text-dark-muted">
                    ml
                  </span>
                  <span className="font-semibold text-gris-800 dark:text-dark-text">
                    {formatNumberEs(registro.ml, 0)}
                  </span>
                </div>
                <div>
                  <span className="block text-[9px] font-semibold uppercase text-gris-500 dark:text-dark-muted">
                    m²
                  </span>
                  <span className="font-semibold text-gris-800 dark:text-dark-text">
                    {formatNumberEs(registro.m2, 0)}
                  </span>
                </div>
                <div>
                  <span className="block text-[9px] font-semibold uppercase text-gris-500 dark:text-dark-muted">
                    m³
                  </span>
                  <span className="font-semibold text-gris-900 dark:text-dark-text">
                    {formatNumberEs(registro.m3, 1)}
                  </span>
                </div>
                <div>
                  <span className="block text-[9px] font-semibold uppercase text-guindo-900 dark:text-dorado-300">
                    kg
                  </span>
                  <span className="font-bold text-guindo-900 dark:text-dorado-300">
                    {formatNumberEs(registro.kg, 1)}
                  </span>
                </div>
              </div>
            </article>
          ))
        )}
      </div>

      {/* Vista escritorio en tabla */}
      <div className="hidden md:block overflow-x-auto">
        <table className="w-full text-left border-collapse min-w-[980px]">
          <thead>
            <tr className="bg-gris-100 dark:bg-dark-elevated/90 text-[10px] font-bold uppercase tracking-wider text-gris-700 dark:text-dorado-300/90 border-b border-gris-300 dark:border-dark-border">
              <th className="py-3 px-4">Fecha</th>
              <th className="py-3 px-3">Cuadrilla</th>
              <th className="py-3 px-4">Ubicación y solicitud</th>
              <th className="py-3 px-3">Categoría</th>
              <th className="py-3 px-3">Acciones</th>
              <th className="py-3 px-3 text-right">ml</th>
              <th className="py-3 px-3 text-right">m²</th>
              <th className="py-3 px-3 text-right">m³</th>
              <th className="py-3 px-4 text-right">kg</th>
            </tr>
          </thead>

          <tbody className="divide-y divide-gris-300/75 dark:divide-dark-border/70 text-xs">
            {isLoading ? (
              <tr>
                <td
                  colSpan={9}
                  className="py-12 text-center text-sm text-gris-500 dark:text-dark-muted"
                >
                  <span className="inline-flex items-center gap-2">
                    <Loader2 className="h-4 w-4 animate-spin text-guindo-900 dark:text-dorado-300" />
                    <span>Cargando actividades realizadas...</span>
                  </span>
                </td>
              </tr>
            ) : visibleRegistros.length === 0 ? (
              <tr>
                <td
                  colSpan={9}
                  className="py-12 text-center text-sm text-gris-500 dark:text-dark-muted"
                >
                  {quickSearch
                    ? 'No hay coincidencias en esta página para el texto buscado.'
                    : 'No se encontraron actividades realizadas con los filtros seleccionados.'}
                </td>
              </tr>
            ) : (
              visibleRegistros.map((registro) => (
                <tr
                  key={registro.id}
                  className="transition-colors hover:bg-guindo-50/40 dark:hover:bg-dark-elevated/50"
                >
                  <td className="py-3 px-4 whitespace-nowrap align-top">
                    <span className="block font-semibold text-gris-900 dark:text-dark-text tabular-nums">
                      {formatFechaCompleta(registro.fecha)}
                    </span>
                    <span className="block text-[10px] text-gris-500 dark:text-dark-muted font-mono">
                      #{registro.id} · Carga {registro.cargaId}
                    </span>
                  </td>

                  <td className="py-3 px-3 whitespace-nowrap align-top text-center">
                    {registro.noCuadrilla !== null ? (
                      <span className="inline-flex items-center justify-center min-w-[28px] px-2 py-0.5 rounded-md text-xs font-bold bg-gris-100 dark:bg-dark-elevated text-gris-900 dark:text-dark-text border border-gris-300 dark:border-dark-border tabular-nums">
                        {registro.noCuadrilla}
                      </span>
                    ) : (
                      <span className="text-gris-500 dark:text-dark-muted">—</span>
                    )}
                  </td>

                  <td className="py-3 px-4 align-top max-w-[340px]">
                    <div className="flex items-start gap-1.5">
                      <MapPin className="h-3.5 w-3.5 text-guindo-900/75 dark:text-dorado-300/80 shrink-0 mt-0.5" />
                      <span className="font-semibold text-gris-900 dark:text-dark-text leading-snug">
                        {registro.ubicacion}
                      </span>
                    </div>
                    <div className="mt-1 flex items-center gap-2 flex-wrap text-[11px] text-gris-500 dark:text-dark-muted">
                      {registro.numeroOficio ? (
                        <span
                          title={registro.solicitadoRaw}
                          className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-dorado-100/80 dark:bg-dorado-500/15 text-dorado-700 dark:text-dorado-300 border border-dorado-500/35 font-mono text-[10px] font-semibold"
                        >
                          <FileText className="h-2.5 w-2.5" />
                          {registro.numeroOficio}
                        </span>
                      ) : (
                        <span className="truncate">{registro.solicitadoRaw}</span>
                      )}
                    </div>
                  </td>

                  <td className="py-3 px-3 whitespace-nowrap align-top">
                    <span
                      className={`inline-flex items-center px-2.5 py-1 rounded-full text-[11px] font-semibold border ${getCategoryBadgeClasses(
                        registro.categoria,
                      )}`}
                    >
                      {registro.categoria}
                    </span>
                  </td>

                  <td className="py-3 px-3 align-top">
                    <div className="flex flex-wrap gap-1 max-w-[175px]">
                      {registro.actividades.map((clave) => (
                        <span
                          key={`${registro.id}-${clave}`}
                          title={ACTIVIDAD_LABEL_MAP[clave] ?? clave}
                          className="px-1.5 py-0.5 rounded text-[10px] font-bold bg-gris-100 dark:bg-dark-elevated text-gris-800 dark:text-dark-text border border-gris-200 dark:border-dark-border"
                        >
                          {clave}
                        </span>
                      ))}
                    </div>
                  </td>

                  <td className="py-3 px-3 text-right whitespace-nowrap align-top tabular-nums text-gris-700 dark:text-dark-muted">
                    {formatNumberEs(registro.ml, 0)}
                  </td>

                  <td className="py-3 px-3 text-right whitespace-nowrap align-top tabular-nums text-gris-700 dark:text-dark-muted">
                    {formatNumberEs(registro.m2, 0)}
                  </td>

                  <td className="py-3 px-3 text-right whitespace-nowrap align-top tabular-nums font-medium text-gris-900 dark:text-dark-text">
                    {formatNumberEs(registro.m3, 1)}
                  </td>

                  <td className="py-3 px-4 text-right whitespace-nowrap align-top tabular-nums font-bold text-guindo-900 dark:text-dorado-300">
                    {formatNumberEs(registro.kg, 1)}
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      {totalRegistrosFiltrados > 0 && (
        <div className="px-4 sm:px-5 py-3.5 border-t border-gris-300 dark:border-dark-border bg-gris-100/75 dark:bg-dark-canvas/40 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <span className="hidden sm:inline text-xs text-gris-700 dark:text-dark-muted tabular-nums">
            Página{' '}
            <strong className="text-gris-900 dark:text-dark-text">
              {state.paginaActual}
            </strong>{' '}
            de{' '}
            <strong className="text-gris-900 dark:text-dark-text">
              {totalPaginas}
            </strong>
          </span>

          <nav
            aria-label="Paginación de registros"
            className="flex items-center justify-between sm:justify-end gap-1.5 sm:gap-1 w-full sm:w-auto"
          >
            <button
              type="button"
              disabled={isLoading || state.paginaActual <= 1}
              onClick={() => void goToPage(state.paginaActual - 1, true)}
              className="inline-flex items-center gap-1 rounded-lg border border-gris-300 dark:border-dark-border bg-blanco dark:bg-dark-elevated px-3 sm:px-2.5 py-2 sm:py-1.5 text-xs font-semibold text-gris-700 dark:text-dark-text hover:border-dorado-500 hover:text-guindo-900 dark:hover:text-dorado-300 disabled:opacity-45 transition-colors cursor-pointer"
            >
              <ChevronLeft className="h-3.5 w-3.5" />
              <span>Anterior</span>
            </button>

            <span className="sm:hidden text-xs font-semibold text-gris-700 dark:text-dark-muted tabular-nums">
              {state.paginaActual} / {totalPaginas}
            </span>

            <div className="hidden sm:flex items-center gap-1">
              {pageNumbers.map((item, idx) =>
                item === 'ellipsis' ? (
                  <span
                    key={`ellipsis-${idx}`}
                    className="px-2 text-xs text-gris-500 dark:text-dark-muted select-none"
                  >
                    …
                  </span>
                ) : (
                  <button
                    key={item}
                    type="button"
                    disabled={isLoading}
                    onClick={() => void goToPage(item, true)}
                    aria-current={item === state.paginaActual ? 'page' : undefined}
                    className={`min-w-[32px] h-8 rounded-lg text-xs font-semibold tabular-nums transition-colors cursor-pointer ${
                      item === state.paginaActual
                        ? 'bg-guindo-900 dark:bg-guindo-700 text-blanco shadow-xs'
                        : 'border border-gris-300 dark:border-dark-border bg-blanco dark:bg-dark-elevated text-gris-700 dark:text-dark-muted hover:border-dorado-600 hover:text-guindo-900 dark:hover:text-dark-text'
                    }`}
                  >
                    {item}
                  </button>
                ),
              )}
            </div>

            <button
              type="button"
              disabled={isLoading || state.paginaActual >= totalPaginas}
              onClick={() => void goToPage(state.paginaActual + 1, true)}
              className="inline-flex items-center gap-1 rounded-lg border border-gris-300 dark:border-dark-border bg-blanco dark:bg-dark-elevated px-3 sm:px-2.5 py-2 sm:py-1.5 text-xs font-semibold text-gris-700 dark:text-dark-text hover:border-dorado-500 hover:text-guindo-900 dark:hover:text-dorado-300 disabled:opacity-45 transition-colors cursor-pointer"
            >
              <span>Siguiente</span>
              <ChevronRight className="h-3.5 w-3.5" />
            </button>
          </nav>
        </div>
      )}
    </section>
  )
}
