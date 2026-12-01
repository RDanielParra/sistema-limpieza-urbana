import {
  AlertCircle,
  ChevronLeft,
  ChevronRight,
  FileSpreadsheet,
  FileText,
  Loader2,
  MapPin,
  RotateCcw,
  Search,
  Tag,
  Users,
  X,
} from 'lucide-react'
import { useMemo, useRef, useState } from 'react'
import { useEstadisticasBuscador } from '../hooks/useEstadisticasBuscador'
import { useEstadisticasController } from '../hooks/useEstadisticasController'
import {
  ACTIVIDADES_CATALOGO,
  formatFechaCompleta,
  formatNumberEs,
  PAGE_SIZE_OPTIONS,
} from '../models/estadisticas.model'
import { estadisticasService } from '../services/estadisticas.service'
import { getCategoryBadgeClasses } from './chartTheme'
import { EstadisticasDatePicker } from './EstadisticasDatePicker'

const CUADRILLAS_CATALOGO = Array.from({ length: 15 }, (_, idx) => idx + 1)

const ACCION_LABEL_MAP: Record<string, string> = Object.fromEntries(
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

export function EstadisticasBuscadorPanel() {
  const { state: dashboardState, disponibilidad } = useEstadisticasController()
  const {
    query,
    resultado,
    paginaActual,
    tamanoPagina,
    totalEncontrado,
    totalPaginas,
    activeFiltersCount,
    isLoading,
    error,
    updateQuery,
    toggleCategoria,
    resetQuery,
    goToPage,
    changePageSize,
  } = useEstadisticasBuscador()

  const resultsTopRef = useRef<HTMLElement>(null)
  const [isExporting, setIsExporting] = useState(false)
  const [exportError, setExportError] = useState<string | null>(null)

  const handleExportResultados = async () => {
    setExportError(null)
    setIsExporting(true)
    try {
      await estadisticasService.exportarBuscadorExcel(query)
    } catch (err: unknown) {
      setExportError(
        err instanceof Error
          ? err.message
          : 'No se pudo generar el archivo de Excel.',
      )
    } finally {
      setIsExporting(false)
    }
  }

  const pageNumbers = useMemo(
    () => buildPageNumbers(paginaActual, totalPaginas),
    [paginaActual, totalPaginas],
  )

  const items = resultado?.items ?? []
  const totales = resultado?.totales

  const startIndex =
    totalEncontrado === 0 ? 0 : (paginaActual - 1) * tamanoPagina + 1
  const endIndex = Math.min(paginaActual * tamanoPagina, totalEncontrado)

  const handlePageChange = (nextPage: number) => {
    goToPage(nextPage)
    resultsTopRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' })
  }

  const selectedCatIds = query.categoriaIds ?? []

  return (
    <div className="space-y-4 sm:space-y-5">
      <section
        aria-label="Buscador de ubicaciones, folios CIGA, oficios y cuadrillas"
        className="bg-blanco dark:bg-dark-surface rounded-2xl border border-gris-300 dark:border-dark-border shadow-sm p-4 sm:p-5 space-y-4 transition-colors duration-200"
      >
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3 pb-3.5 border-b border-gris-300/80 dark:border-dark-border">
          <div className="flex items-center gap-2.5">
            <div className="h-9 w-9 rounded-xl bg-guindo-100 dark:bg-guindo-900/50 text-guindo-900 dark:text-dorado-300 border border-guindo-900/15 dark:border-guindo-700/50 flex items-center justify-center shrink-0">
              <Search className="h-4.5 w-4.5" />
            </div>
            <div className="min-w-0">
              <h2 className="text-sm font-bold text-gris-900 dark:text-dark-text flex items-center gap-2 flex-wrap">
                <span>Buscar ubicación, CIGA, oficio o cuadrilla</span>
                {activeFiltersCount > 0 && (
                  <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-guindo-900 dark:bg-guindo-700 text-blanco tabular-nums">
                    {activeFiltersCount} filtro{activeFiltersCount > 1 ? 's' : ''}
                  </span>
                )}
              </h2>
              <p className="hidden sm:block text-[11px] text-gris-500 dark:text-dark-muted">
                Consulta cualquier actividad realizada en todo el historial por dirección, colonia, folio CIGA, número de oficio, solicitante o cuadrilla.
              </p>
            </div>
          </div>

          {activeFiltersCount > 0 && (
            <button
              type="button"
              onClick={resetQuery}
              className="inline-flex items-center justify-center gap-1.5 w-full sm:w-auto sm:self-start lg:self-auto rounded-lg border border-gris-300 dark:border-dark-border bg-blanco dark:bg-dark-elevated px-3.5 py-2 sm:py-1.5 text-xs font-semibold text-gris-700 dark:text-dark-muted hover:text-guindo-900 dark:hover:text-dorado-300 hover:border-dorado-600 transition-colors cursor-pointer"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              <span>Limpiar búsqueda</span>
            </button>
          )}
        </div>

        {/* Barra de búsqueda principal */}
        <div className="space-y-2.5">
          <div className="relative">
            <Search className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-gris-500 dark:text-dark-muted" />
            <input
              type="text"
              value={query.texto ?? ''}
              onChange={(e) => updateQuery({ texto: e.target.value })}
              placeholder="Calle, colonia, folio CIGA, oficio o acción..."
              className="w-full rounded-xl border border-gris-500/45 dark:border-dark-border bg-blanco dark:bg-dark-canvas pl-10 pr-10 py-2.5 text-base sm:text-sm text-gris-900 dark:text-dark-text placeholder:text-gris-500/80 focus:outline-none focus:ring-2 focus:ring-dorado-500/35 focus:border-guindo-900 dark:focus:border-dorado-400"
            />
            {query.texto && (
              <button
                type="button"
                onClick={() => updateQuery({ texto: '' })}
                aria-label="Limpiar texto de búsqueda"
                className="absolute right-2.5 top-1/2 -translate-y-1/2 h-8 w-8 flex items-center justify-center rounded-md text-gris-500 hover:text-guindo-900 dark:text-dark-muted dark:hover:text-dorado-300 hover:bg-gris-100 dark:hover:bg-dark-elevated cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            )}
          </div>

          <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-0.5 sm:flex-wrap sm:overflow-visible text-[11px]">
            <span className="font-semibold text-gris-500 dark:text-dark-muted mr-1 whitespace-nowrap shrink-0">
              Ejemplos rápidos:
            </span>
            {['Av. Reforma', 'Blvd. Colosio', 'CIGA-2026', 'SSPP/', 'Col. Guerrero'].map(
              (example) => (
                <button
                  key={example}
                  type="button"
                  onClick={() => updateQuery({ texto: example })}
                  className="px-2.5 py-1 sm:py-0.5 rounded-full border border-gris-300 dark:border-dark-border bg-gris-100/70 dark:bg-dark-elevated text-gris-700 dark:text-dark-muted hover:border-dorado-600 hover:text-guindo-900 dark:hover:text-dorado-300 font-medium whitespace-nowrap shrink-0 transition-colors cursor-pointer"
                >
                  {example}
                </button>
              ),
            )}
          </div>
        </div>

        {/* Filtros complementarios */}
        <div className="rounded-xl border border-gris-300 dark:border-dark-border bg-gris-100/70 dark:bg-dark-canvas/45 p-3.5 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-12 gap-3.5 items-end">
          <div className="lg:col-span-3 space-y-1.5">
            <label
              htmlFor="buscador-cuadrilla"
              className="flex items-center gap-1.5 text-xs font-semibold text-gris-800 dark:text-dark-text/90"
            >
              <Users className="h-3.5 w-3.5 text-dorado-700 dark:text-dorado-300" />
              <span>Cuadrilla</span>
            </label>
            <select
              id="buscador-cuadrilla"
              value={query.noCuadrilla ?? ''}
              onChange={(e) =>
                updateQuery({
                  noCuadrilla: e.target.value ? Number(e.target.value) : undefined,
                })
              }
              className="w-full rounded-lg border border-gris-500/45 dark:border-dark-border bg-blanco dark:bg-dark-canvas px-3 py-2.5 sm:py-2 text-base sm:text-xs font-semibold text-gris-900 dark:text-dark-text focus:outline-none focus:ring-2 focus:ring-dorado-500/35 focus:border-guindo-900 dark:focus:border-dorado-400"
            >
              <option value="">Todas las cuadrillas</option>
              {CUADRILLAS_CATALOGO.map((num) => (
                <option key={num} value={num}>
                  Cuadrilla {num}
                </option>
              ))}
            </select>
          </div>

          <div className="lg:col-span-4">
            <EstadisticasDatePicker
              id="buscador-fecha-inicio"
              label="Desde fecha"
              value={query.fechaInicio ?? ''}
              onChange={(val) =>
                updateQuery({ fechaInicio: val || undefined })
              }
              placeholder="Cualquier fecha..."
              rangeStart={query.fechaInicio}
              rangeEnd={query.fechaFin}
              disponibilidad={disponibilidad}
              defaultViewDate={
                query.fechaFin || disponibilidad.minFecha || undefined
              }
            />
          </div>

          <div className="lg:col-span-5">
            <EstadisticasDatePicker
              id="buscador-fecha-fin"
              label="Hasta fecha"
              value={query.fechaFin ?? ''}
              onChange={(val) => updateQuery({ fechaFin: val || undefined })}
              placeholder="Cualquier fecha..."
              rangeStart={query.fechaInicio}
              rangeEnd={query.fechaFin}
              disponibilidad={disponibilidad}
              defaultViewDate={
                query.fechaInicio || disponibilidad.maxFecha || undefined
              }
            />
          </div>
        </div>

        {/* Filtro rápido por tipo de solicitud (Categoría) */}
        <div className="flex items-center gap-1.5 sm:gap-2 overflow-x-auto no-scrollbar pb-0.5 sm:flex-wrap sm:overflow-visible pt-1">
          <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-gris-700 dark:text-dark-muted mr-1 whitespace-nowrap shrink-0">
            <Tag className="h-3.5 w-3.5 text-dorado-700 dark:text-dorado-300" />
            <span>Categoría:</span>
          </span>

          {dashboardState.categorias.map((categoria) => {
            const selected = selectedCatIds.includes(categoria.id)
            return (
              <button
                key={categoria.id}
                type="button"
                onClick={() => toggleCategoria(categoria.id)}
                aria-pressed={selected}
                className={`px-3 py-1.5 rounded-full text-xs font-semibold border whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                  selected
                    ? 'bg-guindo-900 dark:bg-guindo-700 text-blanco border-guindo-900 dark:border-guindo-600 shadow-xs'
                    : 'bg-blanco dark:bg-dark-elevated text-gris-800 dark:text-dark-muted border-gris-300 dark:border-dark-border hover:border-dorado-600 hover:text-guindo-900 dark:hover:text-dark-text'
                }`}
              >
                {categoria.nombre}
              </button>
            )
          })}

          {selectedCatIds.length === 0 && (
            <span className="hidden sm:inline text-[11px] text-gris-500 dark:text-dark-muted italic whitespace-nowrap">
              (Todos los tipos)
            </span>
          )}
        </div>
      </section>

      {(error || exportError) && (
        <div
          role="alert"
          className="rounded-xl border border-guindo-700/35 dark:border-guindo-600/60 bg-guindo-50 dark:bg-guindo-950/60 px-4 py-3 text-xs font-semibold text-guindo-900 dark:text-guindo-100 flex items-center gap-2"
        >
          <AlertCircle className="h-4 w-4 shrink-0" />
          <span>{exportError ?? error}</span>
        </div>
      )}

      {/* Resumen acumulado de los resultados encontrados */}
      {totales && (
        <section
          aria-label="Resumen de los resultados encontrados"
          className="grid grid-cols-2 sm:grid-cols-5 gap-2.5 sm:gap-3"
        >
          {[
            {
              label: 'Actividades encontradas',
              value: formatNumberEs(totales.totalRegistros, 0),
              unit: 'act.',
              highlight: true,
            },
            {
              label: 'Peso acumulado',
              value: formatNumberEs(totales.kg, 1),
              unit: 'kg',
              highlight: false,
            },
            {
              label: 'Volumen retirado',
              value: formatNumberEs(totales.m3, 1),
              unit: 'm³',
              highlight: false,
            },
            {
              label: 'Barrido lineal',
              value: formatNumberEs(totales.ml, 0),
              unit: 'ml',
              highlight: false,
            },
            {
              label: 'Superficie atendida',
              value: formatNumberEs(totales.m2, 0),
              unit: 'm²',
              highlight: false,
            },
          ].map((stat) => (
            <div
              key={stat.label}
              className={`rounded-xl border px-3.5 py-2.5 shadow-xs ${
                stat.highlight
                  ? 'col-span-2 sm:col-span-1 bg-guindo-50/90 dark:bg-guindo-950/50 border-guindo-900/40 dark:border-dorado-400/50'
                  : 'bg-blanco dark:bg-dark-surface border-gris-300 dark:border-dark-border'
              }`}
            >
              <span className="block text-[10px] font-semibold uppercase tracking-wider text-gris-500 dark:text-dark-muted truncate">
                {stat.label}
              </span>
              <span className="mt-1 block text-base sm:text-lg font-bold tabular-nums text-gris-900 dark:text-dark-text leading-tight">
                {stat.value}{' '}
                <span className="text-xs font-semibold text-dorado-700 dark:text-dorado-300">
                  {stat.unit}
                </span>
              </span>
            </div>
          ))}
        </section>
      )}

      {/* Resultados */}
      <section
        ref={resultsTopRef}
        aria-label="Resultados de búsqueda de actividades realizadas"
        className="bg-blanco dark:bg-dark-surface rounded-2xl border border-gris-300 dark:border-dark-border shadow-sm overflow-hidden transition-colors duration-200 scroll-mt-24"
      >
        <div className="px-4 sm:px-5 py-3.5 border-b border-gris-300 dark:border-dark-border flex flex-wrap items-center justify-between gap-3">
          <div>
            <h3 className="text-sm font-bold text-gris-900 dark:text-dark-text">
              Resultados de actividades realizadas
            </h3>
            <p className="text-xs text-gris-500 dark:text-dark-muted tabular-nums">
              {totalEncontrado === 0
                ? 'Sin coincidencias para tu búsqueda'
                : `Mostrando ${formatNumberEs(startIndex, 0)}–${formatNumberEs(endIndex, 0)} de ${formatNumberEs(totalEncontrado, 0)} actividades encontradas`}
            </p>
          </div>

          <div className="flex items-center gap-2 flex-wrap">
            <button
              type="button"
              disabled={isLoading || isExporting || totalEncontrado === 0}
              onClick={() => void handleExportResultados()}
              title="Descargar libro de Excel (.xlsx) con resumen, gráficas y resultados encontrados"
              className="inline-flex items-center gap-1.5 rounded-lg border border-dorado-500/55 bg-dorado-100/55 dark:bg-dorado-500/15 hover:bg-dorado-100 dark:hover:bg-dorado-500/25 text-dorado-700 dark:text-dorado-300 px-3 py-1.5 text-xs font-semibold transition-colors disabled:opacity-50 cursor-pointer"
            >
              {isExporting ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
              ) : (
                <FileSpreadsheet className="h-3.5 w-3.5" />
              )}
              <span>
                {isExporting ? 'Generando Excel...' : 'Exportar Excel'}
              </span>
            </button>

            <label
              htmlFor="buscador-page-size"
              className="text-xs font-medium text-gris-700 dark:text-dark-muted whitespace-nowrap"
            >
              Filas:
            </label>
            <select
              id="buscador-page-size"
              value={tamanoPagina}
              disabled={isLoading}
              onChange={(e) => changePageSize(Number(e.target.value))}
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

        {/* Vista móvil en tarjetas */}
        <div className="md:hidden divide-y divide-gris-300/75 dark:divide-dark-border/70">
          {isLoading ? (
            <div className="py-12 text-center text-sm text-gris-500 dark:text-dark-muted">
              <span className="inline-flex items-center gap-2">
                <Loader2 className="h-4 w-4 animate-spin text-guindo-900 dark:text-dorado-300" />
                <span>Buscando actividades realizadas...</span>
              </span>
            </div>
          ) : items.length === 0 ? (
            <div className="py-12 px-4 text-center text-sm text-gris-500 dark:text-dark-muted">
              No se encontraron actividades que coincidan con los criterios de búsqueda.
            </div>
          ) : (
            items.map((registro) => (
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
                        title={ACCION_LABEL_MAP[clave] ?? clave}
                        className="px-1.5 py-0.5 rounded text-[10px] font-bold bg-gris-100 dark:bg-dark-elevated text-gris-800 dark:text-dark-text border border-gris-300 dark:border-dark-border"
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
                <th className="py-3 px-3 text-center">Cuadrilla</th>
                <th className="py-3 px-4">Ubicación, folio y solicitud</th>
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
                      <span>Buscando actividades realizadas...</span>
                    </span>
                  </td>
                </tr>
              ) : items.length === 0 ? (
                <tr>
                  <td
                    colSpan={9}
                    className="py-12 text-center text-sm text-gris-500 dark:text-dark-muted"
                  >
                    No se encontraron actividades que coincidan con los criterios de búsqueda.
                  </td>
                </tr>
              ) : (
                items.map((registro) => (
                  <tr
                    key={registro.id}
                    className="transition-colors hover:bg-guindo-50/45 dark:hover:bg-dark-elevated/50"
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

                    <td className="py-3 px-4 align-top max-w-[360px]">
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
                            title={ACCION_LABEL_MAP[clave] ?? clave}
                            className="px-1.5 py-0.5 rounded text-[10px] font-bold bg-gris-100 dark:bg-dark-elevated text-gris-800 dark:text-dark-text border border-gris-300 dark:border-dark-border"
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

        {totalEncontrado > 0 && (
          <div className="px-4 sm:px-5 py-3.5 border-t border-gris-300 dark:border-dark-border bg-gris-100/75 dark:bg-dark-canvas/40 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <span className="hidden sm:inline text-xs text-gris-700 dark:text-dark-muted tabular-nums">
              Página{' '}
              <strong className="text-gris-900 dark:text-dark-text">
                {paginaActual}
              </strong>{' '}
              de{' '}
              <strong className="text-gris-900 dark:text-dark-text">
                {totalPaginas}
              </strong>
            </span>

            <nav
              aria-label="Paginación de resultados"
              className="flex items-center justify-between sm:justify-end gap-1.5 sm:gap-1 w-full sm:w-auto"
            >
              <button
                type="button"
                disabled={isLoading || paginaActual <= 1}
                onClick={() => handlePageChange(paginaActual - 1)}
                className="inline-flex items-center gap-1 rounded-lg border border-gris-300 dark:border-dark-border bg-blanco dark:bg-dark-elevated px-3 sm:px-2.5 py-2 sm:py-1.5 text-xs font-semibold text-gris-700 dark:text-dark-text hover:border-dorado-600 hover:text-guindo-900 dark:hover:text-dorado-300 disabled:opacity-45 transition-colors cursor-pointer"
              >
                <ChevronLeft className="h-3.5 w-3.5" />
                <span>Anterior</span>
              </button>

              <span className="sm:hidden text-xs font-semibold text-gris-700 dark:text-dark-muted tabular-nums">
                {paginaActual} / {totalPaginas}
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
                      onClick={() => handlePageChange(item)}
                      aria-current={item === paginaActual ? 'page' : undefined}
                      className={`min-w-[32px] h-8 rounded-lg text-xs font-semibold tabular-nums transition-colors cursor-pointer ${
                        item === paginaActual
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
                disabled={isLoading || paginaActual >= totalPaginas}
                onClick={() => handlePageChange(paginaActual + 1)}
                className="inline-flex items-center gap-1 rounded-lg border border-gris-300 dark:border-dark-border bg-blanco dark:bg-dark-elevated px-3 sm:px-2.5 py-2 sm:py-1.5 text-xs font-semibold text-gris-700 dark:text-dark-text hover:border-dorado-600 hover:text-guindo-900 dark:hover:text-dorado-300 disabled:opacity-45 transition-colors cursor-pointer"
              >
                <span>Siguiente</span>
                <ChevronRight className="h-3.5 w-3.5" />
              </button>
            </nav>
          </div>
        )}
      </section>
    </div>
  )
}
