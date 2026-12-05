import {
  AlertCircle,
  AlertTriangle,
  CheckCircle2,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ChevronUp,
  FileSpreadsheet,
  Info,
  Loader2,
  Plus,
  RotateCcw,
  Search,
  X,
} from 'lucide-react'
import {
  useActionState,
  useCallback,
  useDeferredValue,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react'
import { HttpError } from '../../core/services/http.client'
import {
  COMMON_SPECIAL_ACTIVITIES,
  MONTHS_ES,
  REPORT_CATEGORIES,
  STANDARD_ACTIVITY_CODES,
  type CargaMensualDto,
  type ConfirmarReporteResponse,
  type PrevisualizarReporteResponse,
  type RegistroPrevisualizacionDto,
} from '../models/reporte.model'
import { reportesService } from '../services/reportes.service'
import { ReportesPreviewMobileCard } from './ReportesPreviewMobileCard'
import { ReportesPreviewRow } from './ReportesPreviewRow'

const PREVIEW_PAGE_SIZE_OPTIONS = [25, 50, 100] as const
const DEFAULT_PREVIEW_PAGE_SIZE = 50

interface ConfirmFormState {
  status: 'idle' | 'error' | 'success'
  error: string | null
}

const INITIAL_CONFIRM_STATE: ConfirmFormState = {
  status: 'idle',
  error: null,
}

interface ReportesPreviewTableProps {
  preview: PrevisualizarReporteResponse
  editedCount: number
  recentLoads: readonly CargaMensualDto[]
  onUpdateRow: (
    idTemporal: string,
    changes: Partial<Omit<RegistroPrevisualizacionDto, 'idTemporal' | 'kg'>>,
  ) => void
  onToggleActivity: (idTemporal: string, code: string) => void
  onSetCustomActivity: (idTemporal: string, customText: string) => void
  onAddRow: (hoja: string) => void
  onDeleteRow: (idTemporal: string) => void
  onSetPeriod: (mes: number | null, anio: number | null) => void
  onConfirmed: (response: ConfirmarReporteResponse) => void
  onDiscard: () => void
}

function getSortedSheets(
  registros: readonly RegistroPrevisualizacionDto[],
): [string, number][] {
  const map = new Map<string, number>()
  for (const row of registros) {
    map.set(row.hoja, (map.get(row.hoja) ?? 0) + 1)
  }
  return Array.from(map.entries()).sort(
    ([a], [b]) => (Number(a) || 999) - (Number(b) || 999),
  )
}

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

export function ReportesPreviewTable({
  preview,
  editedCount,
  recentLoads,
  onUpdateRow,
  onToggleActivity,
  onSetCustomActivity,
  onAddRow,
  onDeleteRow,
  onSetPeriod,
  onConfirmed,
  onDiscard,
}: ReportesPreviewTableProps) {
  const sheets = useMemo(
    () => getSortedSheets(preview.registros),
    [preview.registros],
  )
  const firstAvailableSheet = sheets[0]?.[0] ?? 'ALL'

  const [lastFileKey, setLastFileKey] = useState(
    `${preview.nombreArchivo}|${preview.totalHojasLeidas}`,
  )
  const [selectedSheet, setSelectedSheet] = useState<string>(firstAvailableSheet)
  const [searchTerm, setSearchTerm] = useState('')
  const [categoryFilter, setCategoryFilter] = useState<string>('ALL')
  const [showWarnings, setShowWarnings] = useState(false)
  const [confirmedOverwriteKey, setConfirmedOverwriteKey] = useState<string | null>(null)
  const [serverOverwriteKey, setServerOverwriteKey] = useState<string | null>(null)
  const [currentPage, setCurrentPage] = useState(1)
  const [pageSize, setPageSize] = useState<number>(DEFAULT_PREVIEW_PAGE_SIZE)

  const tableSectionRef = useRef<HTMLElement>(null)

  const currentFileKey = `${preview.nombreArchivo}|${preview.totalHojasLeidas}`
  const overwriteTargetKey = `${currentFileKey}|${preview.mes ?? ''}|${preview.anio ?? ''}`
  const activeTargetKeyRef = useRef(overwriteTargetKey)

  useEffect(() => {
    activeTargetKeyRef.current = overwriteTargetKey
  }, [overwriteTargetKey])

  const confirmOverwrite = confirmedOverwriteKey === overwriteTargetKey
  const serverRequiresOverwrite = serverOverwriteKey === overwriteTargetKey

  if (lastFileKey !== currentFileKey) {
    setLastFileKey(currentFileKey)
    setSelectedSheet(firstAvailableSheet)
    setSearchTerm('')
    setCategoryFilter('ALL')
    setCurrentPage(1)
  }

  const effectiveSheet =
    selectedSheet === 'ALL' || sheets.some(([hoja]) => hoja === selectedSheet)
      ? selectedSheet
      : firstAvailableSheet

  const deferredSearchTerm = useDeferredValue(searchTerm)
  const isSearchStale = searchTerm !== deferredSearchTerm

  const filteredRows = useMemo(() => {
    const query = deferredSearchTerm.trim().toLowerCase()
    return preview.registros.filter((row) => {
      if (effectiveSheet !== 'ALL' && row.hoja !== effectiveSheet) return false
      if (categoryFilter !== 'ALL' && row.categoria !== categoryFilter) {
        return false
      }
      if (!query) return true

      return (
        row.ubicacion.toLowerCase().includes(query) ||
        row.solicitadoRaw.toLowerCase().includes(query) ||
        (row.numeroOficio?.toLowerCase().includes(query) ?? false) ||
        row.actividades.some((act) => act.toLowerCase().includes(query))
      )
    })
  }, [preview.registros, effectiveSheet, categoryFilter, deferredSearchTerm])

  const totalPages = Math.max(1, Math.ceil(filteredRows.length / pageSize))
  const safePage = Math.min(currentPage, totalPages)

  const paginatedRows = useMemo(() => {
    const start = (safePage - 1) * pageSize
    return filteredRows.slice(start, start + pageSize)
  }, [filteredRows, safePage, pageSize])

  const pageNumbers = useMemo(
    () => buildPageNumbers(safePage, totalPages),
    [safePage, totalPages],
  )

  const startIndex =
    filteredRows.length === 0 ? 0 : (safePage - 1) * pageSize + 1
  const endIndex = Math.min(safePage * pageSize, filteredRows.length)

  const totals = useMemo(() => {
    return filteredRows.reduce(
      (acc, row) => ({
        ml: acc.ml + row.ml,
        m2: acc.m2 + row.m2,
        m3: acc.m3 + row.m3,
        kg: acc.kg + row.kg,
      }),
      { ml: 0, m2: 0, m3: 0, kg: 0 },
    )
  }, [filteredRows])

  const invalidRowsCount = useMemo(() => {
    return preview.registros.filter(
      (row) => !row.ubicacion.trim() || !row.fecha,
    ).length
  }, [preview.registros])

  const existingLoadForPeriod = useMemo(() => {
    if (!preview.mes || !preview.anio) return null
    return (
      recentLoads.find(
        (load) => load.mes === preview.mes && load.anio === preview.anio,
      ) ?? null
    )
  }, [recentLoads, preview.mes, preview.anio])

  const availableCategories = useMemo(() => {
    const set = new Set<string>(REPORT_CATEGORIES)
    for (const row of preview.registros) {
      if (row.categoria) set.add(row.categoria)
    }
    return Array.from(set)
  }, [preview.registros])

  const handleSelectSheet = useCallback((sheet: string) => {
    setSelectedSheet(sheet)
    setCurrentPage(1)
  }, [])

  const handleSearchChange = useCallback((value: string) => {
    setSearchTerm(value)
    setCurrentPage(1)
  }, [])

  const handleCategoryChange = useCallback((value: string) => {
    setCategoryFilter(value)
    setCurrentPage(1)
  }, [])

  const handlePageChange = useCallback((nextPage: number) => {
    setCurrentPage(Math.max(1, nextPage))
    tableSectionRef.current?.scrollIntoView({
      behavior: 'smooth',
      block: 'start',
    })
  }, [])

  const handlePageSizeChange = useCallback((nextSize: number) => {
    setPageSize(nextSize)
    setCurrentPage(1)
  }, [])

  const activeHojaForAdd =
    effectiveSheet !== 'ALL' ? effectiveSheet : (sheets[0]?.[0] ?? '1')

  const handleAddRow = useCallback(() => {
    onAddRow(activeHojaForAdd)
    const nextTotal = filteredRows.length + 1
    setCurrentPage(Math.max(1, Math.ceil(nextTotal / pageSize)))
  }, [onAddRow, activeHojaForAdd, filteredRows.length, pageSize])

  const confirmAction = async (): Promise<ConfirmFormState> => {
    if (preview.registros.length === 0) {
      return {
        status: 'error',
        error: 'Debe existir al menos un registro para confirmar la carga.',
      }
    }

    if (!preview.mes || !preview.anio) {
      return {
        status: 'error',
        error: 'Selecciona el mes y año correspondientes a este archivo.',
      }
    }

    const firstInvalid = preview.registros.find(
      (row) => !row.ubicacion.trim() || !row.fecha,
    )
    if (firstInvalid) {
      return {
        status: 'error',
        error: `Hay ${invalidRowsCount} registro(s) sin fecha o ubicación completa (revisa Día ${firstInvalid.hoja}).`,
      }
    }

    if ((existingLoadForPeriod || serverRequiresOverwrite) && !confirmOverwrite) {
      return {
        status: 'error',
        error:
          'Ya existe una carga para este periodo. Marca la casilla de confirmación de reemplazo arriba antes de guardar.',
      }
    }

    const submitTargetKey = overwriteTargetKey

    try {
      const response = await reportesService.confirmarCarga({
        mes: preview.mes,
        anio: preview.anio,
        nombreArchivo: preview.nombreArchivo,
        reemplazarExistente: confirmOverwrite,
        registros: preview.registros.map((row) => ({
          fecha: row.fecha!,
          noCuadrilla: row.noCuadrilla,
          ubicacion: row.ubicacion.trim(),
          actividades: row.actividades,
          solicitadoRaw: row.solicitadoRaw.trim() || 'Sin especificar',
          numeroOficio: row.numeroOficio?.trim() || null,
          categoria: row.categoria || 'Otros',
          ml: row.ml,
          m2: row.m2,
          m3: row.m3,
        })),
      })

      setServerOverwriteKey(null)
      setConfirmedOverwriteKey(null)
      onConfirmed(response)
      return { status: 'success', error: null }
    } catch (err) {
      if (
        err instanceof HttpError &&
        err.status === 409 &&
        activeTargetKeyRef.current === submitTargetKey
      ) {
        setServerOverwriteKey(submitTargetKey)
      }
      return {
        status: 'error',
        error:
          err instanceof Error
            ? err.message
            : 'No se pudo confirmar la carga mensual.',
      }
    }
  }

  const [confirmState, formAction, isConfirming] = useActionState(
    confirmAction,
    INITIAL_CONFIRM_STATE,
  )

  const showPaginationBar =
    filteredRows.length > pageSize ||
    (effectiveSheet === 'ALL' && filteredRows.length > 0)

  return (
    <div className="space-y-4 sm:space-y-5">
      <section className="bg-blanco dark:bg-dark-surface rounded-2xl border border-gris-300 dark:border-dark-border shadow-sm overflow-hidden transition-colors duration-200">
        <div className="h-1.5 bg-gradient-to-r from-guindo-900 via-dorado-500 to-guindo-900 dark:from-guindo-700 dark:via-dorado-400/80 dark:to-guindo-700" />

        <div className="p-4 sm:p-6 space-y-4 sm:space-y-5">
          <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
            <div className="flex items-start gap-3 sm:gap-3.5 min-w-0">
              <div className="h-10 w-10 sm:h-11 sm:w-11 rounded-xl bg-guindo-100 dark:bg-guindo-900/50 text-guindo-900 dark:text-dorado-300 border border-guindo-900/15 dark:border-guindo-700/60 flex items-center justify-center shrink-0">
                <FileSpreadsheet className="h-5 w-5" />
              </div>
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="text-[10px] sm:text-[11px] font-semibold uppercase tracking-[0.14em] sm:tracking-[0.16em] text-dorado-700 dark:text-dorado-300">
                    Paso 2 de 2 · Revisión y edición
                  </span>
                  {editedCount > 0 && (
                    <span className="px-2 py-0.5 rounded-full text-[10px] sm:text-[11px] font-semibold bg-dorado-100 dark:bg-dorado-500/15 text-dorado-700 dark:text-dorado-300 border border-dorado-500/40">
                      {editedCount} editada(s)
                    </span>
                  )}
                </div>
                <h1 className="text-base sm:text-xl font-bold text-gris-900 dark:text-dark-text truncate">
                  {preview.nombreArchivo}
                </h1>
                <p className="text-xs text-gris-500 dark:text-dark-muted">
                  {preview.totalHojasLeidas} hojas · {preview.registros.length}{' '}
                  registros · Conversión {preview.factorKgPorM3} kg/m³
                </p>
              </div>
            </div>

            <div className="grid grid-cols-2 sm:flex sm:flex-wrap items-center gap-2.5">
              <div className="flex flex-col sm:flex-row sm:items-center gap-1 sm:gap-2">
                <label
                  htmlFor="reporte-mes"
                  className="text-xs font-semibold text-gris-700 dark:text-dark-muted"
                >
                  Mes:
                </label>
                <select
                  id="reporte-mes"
                  value={preview.mes ?? ''}
                  onChange={(e) =>
                    onSetPeriod(
                      e.target.value ? Number(e.target.value) : null,
                      preview.anio,
                    )
                  }
                  className="w-full sm:w-auto rounded-lg border border-gris-300 dark:border-dark-border bg-blanco dark:bg-dark-canvas px-2.5 py-2 sm:py-1.5 text-base sm:text-xs font-semibold text-gris-900 dark:text-dark-text focus:outline-none focus:border-guindo-900 dark:focus:border-dorado-400"
                >
                  <option value="">Seleccionar</option>
                  {MONTHS_ES.map((m) => (
                    <option key={m.value} value={m.value}>
                      {m.label}
                    </option>
                  ))}
                </select>
              </div>

              <div className="flex flex-col sm:flex-row sm:items-center gap-1 sm:gap-2">
                <label
                  htmlFor="reporte-anio"
                  className="text-xs font-semibold text-gris-700 dark:text-dark-muted"
                >
                  Año:
                </label>
                <input
                  id="reporte-anio"
                  type="number"
                  inputMode="numeric"
                  min={2020}
                  max={2100}
                  value={preview.anio ?? ''}
                  onChange={(e) =>
                    onSetPeriod(
                      preview.mes,
                      e.target.value ? Number(e.target.value) : null,
                    )
                  }
                  className="w-full sm:w-24 rounded-lg border border-gris-300 dark:border-dark-border bg-blanco dark:bg-dark-canvas px-3 py-2 sm:py-1.5 text-base sm:text-xs font-semibold tabular-nums text-gris-900 dark:text-dark-text focus:outline-none focus:border-guindo-900 dark:focus:border-dorado-400"
                />
              </div>
            </div>
          </div>

          <div className="grid grid-cols-2 lg:grid-cols-4 gap-2.5 sm:gap-3">
            <div className="rounded-xl bg-gris-100/80 dark:bg-dark-canvas/60 border border-gris-300 dark:border-dark-border px-3.5 sm:px-4 py-2.5 sm:py-3">
              <span className="block text-[10px] sm:text-[11px] font-medium text-gris-500 dark:text-dark-muted truncate">
                Barrido Manual (ml)
              </span>
              <span className="text-base sm:text-lg font-bold tabular-nums text-gris-900 dark:text-dark-text">
                {totals.ml.toLocaleString('es-MX', { maximumFractionDigits: 2 })}
              </span>
            </div>
            <div className="rounded-xl bg-gris-100/80 dark:bg-dark-canvas/60 border border-gris-300 dark:border-dark-border px-3.5 sm:px-4 py-2.5 sm:py-3">
              <span className="block text-[10px] sm:text-[11px] font-medium text-gris-500 dark:text-dark-muted truncate">
                Área atendida (m²)
              </span>
              <span className="text-base sm:text-lg font-bold tabular-nums text-gris-900 dark:text-dark-text">
                {totals.m2.toLocaleString('es-MX', { maximumFractionDigits: 2 })}
              </span>
            </div>
            <div className="rounded-xl bg-gris-100/80 dark:bg-dark-canvas/60 border border-gris-300 dark:border-dark-border px-3.5 sm:px-4 py-2.5 sm:py-3">
              <span className="block text-[10px] sm:text-[11px] font-medium text-gris-500 dark:text-dark-muted truncate">
                Volumen total (m³)
              </span>
              <span className="text-base sm:text-lg font-bold tabular-nums text-gris-900 dark:text-dark-text">
                {totals.m3.toLocaleString('es-MX', { maximumFractionDigits: 2 })}
              </span>
            </div>
            <div className="rounded-xl bg-guindo-50 dark:bg-guindo-900/35 border border-guindo-900/20 dark:border-guindo-700/60 px-3.5 sm:px-4 py-2.5 sm:py-3">
              <span className="block text-[10px] sm:text-[11px] font-medium text-guindo-900 dark:text-dorado-300 truncate">
                Peso calculado (kg)
              </span>
              <span className="text-base sm:text-lg font-bold tabular-nums text-guindo-900 dark:text-dark-text">
                {totals.kg.toLocaleString('es-MX', {
                  minimumFractionDigits: 2,
                  maximumFractionDigits: 2,
                })}
              </span>
            </div>
          </div>

          {(existingLoadForPeriod || serverRequiresOverwrite) && (
            <div
              role="status"
              className="rounded-xl border border-dorado-500/55 bg-dorado-100/55 dark:bg-dorado-500/15 px-3.5 sm:px-4 py-3 flex items-start gap-2.5 text-xs text-dorado-700 dark:text-dorado-300"
            >
              <AlertTriangle className="h-4 w-4 shrink-0 mt-0.5" />
              <div className="space-y-2 flex-1">
                <p className="font-bold">
                  Ya existe una carga guardada para{' '}
                  {MONTHS_ES.find((m) => m.value === preview.mes)?.label ??
                    `Mes ${preview.mes}`}{' '}
                  {preview.anio}
                </p>
                {existingLoadForPeriod && (
                  <p className="text-[11px] opacity-90">
                    Archivo actual: <strong>{existingLoadForPeriod.nombreArchivo}</strong> (
                    {existingLoadForPeriod.totalRegistros.toLocaleString('es-MX')} registros).
                  </p>
                )}
                <label className="inline-flex items-center gap-2 cursor-pointer font-semibold text-gris-900 dark:text-dark-text bg-blanco/80 dark:bg-dark-surface/70 px-3 py-1.5 rounded-lg border border-dorado-500/40">
                  <input
                    type="checkbox"
                    checked={confirmOverwrite}
                    onChange={(e) =>
                      setConfirmedOverwriteKey(
                        e.target.checked ? overwriteTargetKey : null,
                      )
                    }
                    className="h-3.5 w-3.5 accent-guindo-900 cursor-pointer"
                  />
                  <span>Confirmo reemplazar la carga anterior de este periodo</span>
                </label>
              </div>
            </div>
          )}

          <datalist id="slu-special-activities-list">
            {COMMON_SPECIAL_ACTIVITIES.map((item) => (
              <option key={item} value={item} />
            ))}
          </datalist>

          {preview.advertencias.length > 0 && (
            <div className="rounded-xl border border-dorado-500/40 bg-dorado-100/40 dark:bg-dorado-500/10 overflow-hidden">
              <button
                type="button"
                onClick={() => setShowWarnings((prev) => !prev)}
                className="w-full px-3.5 sm:px-4 py-2.5 flex items-center justify-between text-xs font-semibold text-dorado-700 dark:text-dorado-300 cursor-pointer"
              >
                <span className="inline-flex items-center gap-2 text-left">
                  <AlertTriangle className="h-4 w-4 shrink-0" />
                  <span>
                    {preview.advertencias.length} aviso(s) del servidor sobre el
                    archivo
                  </span>
                </span>
                {showWarnings ? (
                  <ChevronUp className="h-4 w-4 shrink-0" />
                ) : (
                  <ChevronDown className="h-4 w-4 shrink-0" />
                )}
              </button>
              {showWarnings && (
                <ul className="px-4 pb-3 pt-0.5 space-y-1 text-xs text-gris-700 dark:text-dark-muted list-disc list-inside">
                  {preview.advertencias.map((warning) => (
                    <li key={warning}>{warning}</li>
                  ))}
                </ul>
              )}
            </div>
          )}
        </div>
      </section>

      <section
        ref={tableSectionRef}
        className="bg-blanco dark:bg-dark-surface rounded-2xl border border-gris-300 dark:border-dark-border shadow-sm overflow-hidden transition-colors duration-200 scroll-mt-24"
      >
        <div className="px-4 sm:px-5 pt-4 pb-3.5 border-b border-gris-300 dark:border-dark-border space-y-3">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 sm:gap-3">
            <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-0.5">
              {sheets.map(([hoja, count]) => (
                <button
                  key={hoja}
                  type="button"
                  onClick={() => handleSelectSheet(hoja)}
                  className={`px-3.5 py-1.5 rounded-full text-xs font-semibold whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                    effectiveSheet === hoja
                      ? 'bg-guindo-900 dark:bg-guindo-700 text-blanco shadow-xs'
                      : 'bg-gris-100 dark:bg-dark-elevated text-gris-700 dark:text-dark-muted border border-gris-300/80 dark:border-dark-border hover:text-guindo-900 dark:hover:text-dark-text'
                  }`}
                >
                  Día {hoja} ({count})
                </button>
              ))}
              <button
                type="button"
                onClick={() => handleSelectSheet('ALL')}
                className={`px-3.5 py-1.5 rounded-full text-xs font-semibold whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                  effectiveSheet === 'ALL'
                    ? 'bg-guindo-900 dark:bg-guindo-700 text-blanco shadow-xs'
                    : 'bg-gris-100 dark:bg-dark-elevated text-gris-700 dark:text-dark-muted border border-gris-300/80 dark:border-dark-border hover:text-guindo-900 dark:hover:text-dark-text'
                }`}
              >
                Todos ({preview.registros.length})
              </button>
            </div>

            <button
              type="button"
              onClick={handleAddRow}
              className="w-full sm:w-auto inline-flex items-center justify-center gap-1.5 rounded-lg border border-dorado-500/60 bg-dorado-100/50 dark:bg-dorado-500/15 hover:bg-dorado-100 dark:hover:bg-dorado-500/25 px-3 py-2 sm:py-1.5 text-xs font-semibold text-dorado-700 dark:text-dorado-300 transition-colors cursor-pointer shrink-0"
            >
              <Plus className="h-3.5 w-3.5" />
              <span>Agregar fila (Día {activeHojaForAdd})</span>
            </button>
          </div>

          <div className="flex flex-col md:flex-row md:items-center justify-between gap-2.5">
            <div className="flex flex-1 flex-col sm:flex-row gap-2">
              <div className="relative flex-1 sm:max-w-sm">
                <Search className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-gris-500 dark:text-dark-muted" />
                <input
                  type="text"
                  value={searchTerm}
                  onChange={(e) => handleSearchChange(e.target.value)}
                  placeholder="Buscar ubicación, solicitante o folio..."
                  className="w-full rounded-lg border border-gris-300 dark:border-dark-border bg-blanco dark:bg-dark-canvas pl-8 pr-8 py-2 sm:py-1.5 text-base sm:text-xs text-gris-900 dark:text-dark-text placeholder:text-gris-500/70 focus:outline-none focus:border-guindo-900 dark:focus:border-dorado-400"
                />
                {searchTerm && (
                  <button
                    type="button"
                    onClick={() => handleSearchChange('')}
                    aria-label="Limpiar búsqueda"
                    className="absolute right-2 top-1/2 -translate-y-1/2 p-1 rounded text-gris-500 hover:text-gris-900 dark:text-dark-muted dark:hover:text-dark-text cursor-pointer"
                  >
                    <X className="h-3.5 w-3.5" />
                  </button>
                )}
              </div>

              <select
                aria-label="Filtrar por categoría"
                value={categoryFilter}
                onChange={(e) => handleCategoryChange(e.target.value)}
                className="rounded-lg border border-gris-300 dark:border-dark-border bg-blanco dark:bg-dark-canvas px-3 py-2 sm:py-1.5 text-base sm:text-xs font-medium text-gris-800 dark:text-dark-text focus:outline-none focus:border-guindo-900 dark:focus:border-dorado-400"
              >
                <option value="ALL">Todas las categorías</option>
                {availableCategories.map((cat) => (
                  <option key={cat} value={cat}>
                    {cat}
                  </option>
                ))}
              </select>
            </div>

            <p className="inline-flex items-center gap-1.5 text-[11px] text-gris-500 dark:text-dark-muted">
              <Info className="h-3.5 w-3.5 text-dorado-700 dark:text-dorado-300 shrink-0" />
              <span className="lg:hidden">Toca cualquier campo para editarlo.</span>
              <span className="hidden lg:inline">
                Haz clic directamente sobre cualquier dato para editarlo.
              </span>
            </p>
          </div>
        </div>

        {/* Vista móvil / tablet en tarjetas editables */}
        <div
          className={`lg:hidden p-3 sm:p-4 space-y-3 bg-gris-100/40 dark:bg-dark-canvas/35 transition-opacity duration-150 ${
            isSearchStale ? 'opacity-70' : 'opacity-100'
          }`}
        >
          {paginatedRows.length === 0 ? (
            <div className="py-12 text-center text-sm text-gris-500 dark:text-dark-muted">
              No se encontraron registros con los filtros actuales.
            </div>
          ) : (
            paginatedRows.map((row) => (
              <ReportesPreviewMobileCard
                key={row.idTemporal}
                row={row}
                factorKgPorM3={preview.factorKgPorM3}
                onUpdateRow={onUpdateRow}
                onToggleActivity={onToggleActivity}
                onSetCustomActivity={onSetCustomActivity}
                onDeleteRow={onDeleteRow}
              />
            ))
          )}
        </div>

        {/* Vista escritorio en tabla */}
        <div
          className={`hidden lg:block overflow-x-auto transition-opacity duration-150 ${
            isSearchStale ? 'opacity-70' : 'opacity-100'
          }`}
        >
          <table className="w-full text-left border-collapse min-w-[1040px]">
            <thead>
              <tr className="bg-gris-100/90 dark:bg-dark-elevated/90 text-[10px] font-bold uppercase tracking-wider text-gris-700 dark:text-dorado-300/90 border-b border-gris-300 dark:border-dark-border">
                <th className="py-3 px-2.5 w-[116px]">Día / Fecha</th>
                <th className="py-3 px-1.5 w-[56px] text-center">Cuad.</th>
                <th className="py-3 px-2.5">Ubicación</th>
                <th className="py-3 px-2 w-[272px] text-center">
                  Actividades
                </th>
                <th className="py-3 px-2.5 w-[212px]">Solicitó y Categoría</th>
                <th className="py-3 px-1.5 w-[76px] text-right">Barrido (ml)</th>
                <th className="py-3 px-1.5 w-[76px] text-right">Área (m²)</th>
                <th className="py-3 px-1.5 w-[58px] text-right">M³</th>
                <th className="py-3 px-2.5 w-[84px] text-right">Peso (kg)</th>
                <th className="py-3 px-1 w-[38px]" aria-label="Acciones" />
              </tr>
            </thead>
            <tbody className="divide-y divide-gris-300/70 dark:divide-dark-border/70 text-xs">
              {paginatedRows.length === 0 ? (
                <tr>
                  <td
                    colSpan={10}
                    className="py-12 text-center text-sm text-gris-500 dark:text-dark-muted"
                  >
                    No se encontraron registros con los filtros actuales.
                  </td>
                </tr>
              ) : (
                paginatedRows.map((row, index) => (
                  <ReportesPreviewRow
                    key={row.idTemporal}
                    row={row}
                    isAlt={index % 2 === 1}
                    factorKgPorM3={preview.factorKgPorM3}
                    onUpdateRow={onUpdateRow}
                    onToggleActivity={onToggleActivity}
                    onSetCustomActivity={onSetCustomActivity}
                    onDeleteRow={onDeleteRow}
                  />
                ))
              )}
            </tbody>
          </table>
        </div>

        {showPaginationBar && (
          <div className="px-4 sm:px-5 py-3 border-t border-gris-300 dark:border-dark-border bg-gris-100/60 dark:bg-dark-canvas/40 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="flex flex-wrap items-center justify-between sm:justify-start gap-3 text-xs text-gris-700 dark:text-dark-muted tabular-nums">
              <span>
                Mostrando{' '}
                <strong className="text-gris-900 dark:text-dark-text">
                  {startIndex}–{endIndex}
                </strong>{' '}
                de{' '}
                <strong className="text-gris-900 dark:text-dark-text">
                  {filteredRows.length}
                </strong>{' '}
                filas
              </span>
              <div className="flex items-center gap-1.5">
                <label
                  htmlFor="preview-page-size"
                  className="text-xs font-medium text-gris-700 dark:text-dark-muted"
                >
                  Por página:
                </label>
                <select
                  id="preview-page-size"
                  value={pageSize}
                  onChange={(e) => handlePageSizeChange(Number(e.target.value))}
                  className="rounded-lg border border-gris-300 dark:border-dark-border bg-blanco dark:bg-dark-canvas px-2 py-1 text-sm sm:text-xs font-semibold text-gris-800 dark:text-dark-text focus:outline-none focus:border-guindo-900 dark:focus:border-dorado-400"
                >
                  {PREVIEW_PAGE_SIZE_OPTIONS.map((size) => (
                    <option key={size} value={size}>
                      {size}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            {totalPages > 1 && (
              <nav
                aria-label="Paginación de vista previa"
                className="flex items-center justify-between sm:justify-end gap-1.5 sm:gap-1 w-full sm:w-auto"
              >
                <button
                  type="button"
                  disabled={safePage <= 1}
                  onClick={() => handlePageChange(safePage - 1)}
                  className="inline-flex items-center gap-1 rounded-lg border border-gris-300 dark:border-dark-border bg-blanco dark:bg-dark-elevated px-3 sm:px-2.5 py-2 sm:py-1.5 text-xs font-semibold text-gris-700 dark:text-dark-text hover:border-dorado-500 hover:text-guindo-900 dark:hover:text-dorado-300 disabled:opacity-45 transition-colors cursor-pointer"
                >
                  <ChevronLeft className="h-3.5 w-3.5" />
                  <span>Anterior</span>
                </button>

                <span className="sm:hidden text-xs font-semibold text-gris-700 dark:text-dark-muted tabular-nums">
                  {safePage} / {totalPages}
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
                        onClick={() => handlePageChange(item)}
                        aria-current={item === safePage ? 'page' : undefined}
                        className={`min-w-[32px] h-8 rounded-lg text-xs font-semibold tabular-nums transition-colors cursor-pointer ${
                          item === safePage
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
                  disabled={safePage >= totalPages}
                  onClick={() => handlePageChange(safePage + 1)}
                  className="inline-flex items-center gap-1 rounded-lg border border-gris-300 dark:border-dark-border bg-blanco dark:bg-dark-elevated px-3 sm:px-2.5 py-2 sm:py-1.5 text-xs font-semibold text-gris-700 dark:text-dark-text hover:border-dorado-500 hover:text-guindo-900 dark:hover:text-dorado-300 disabled:opacity-45 transition-colors cursor-pointer"
                >
                  <span>Siguiente</span>
                  <ChevronRight className="h-3.5 w-3.5" />
                </button>
              </nav>
            )}
          </div>
        )}

        <div className="px-4 sm:px-5 py-2.5 border-t border-gris-300/70 dark:border-dark-border/70 bg-gris-100/40 dark:bg-dark-canvas/40 flex flex-wrap items-center gap-x-3.5 sm:gap-x-4 gap-y-1 text-[11px] text-gris-500 dark:text-dark-muted">
          <span className="font-semibold text-gris-700 dark:text-dark-text">
            Claves:
          </span>
          {STANDARD_ACTIVITY_CODES.map((act) => (
            <span key={act.code}>
              <strong className="text-guindo-900 dark:text-dorado-300">
                {act.code}
              </strong>{' '}
              {act.label}
            </span>
          ))}
        </div>

        <form
          action={formAction}
          className="px-4 sm:px-5 py-4 bg-gris-100/70 dark:bg-dark-elevated/60 border-t border-gris-300 dark:border-dark-border flex flex-col sm:flex-row sm:items-center justify-between gap-3.5 sm:gap-4"
        >
          <div className="space-y-1 text-xs">
            {confirmState.error ? (
              <p
                role="alert"
                className="flex items-center gap-1.5 text-guindo-900 dark:text-guindo-100 font-semibold"
              >
                <AlertCircle className="h-4 w-4 shrink-0" />
                <span>{confirmState.error}</span>
              </p>
            ) : invalidRowsCount > 0 ? (
              <p className="flex items-center gap-1.5 text-dorado-700 dark:text-dorado-300 font-medium">
                <AlertTriangle className="h-4 w-4 shrink-0" />
                <span>
                  Hay {invalidRowsCount} fila(s) incompleta(s) (sin ubicación o
                  fecha).
                </span>
              </p>
            ) : (
              <p className="text-gris-700 dark:text-dark-muted">
                Mostrando{' '}
                <strong className="text-gris-900 dark:text-dark-text">
                  {filteredRows.length}
                </strong>{' '}
                de{' '}
                <strong className="text-gris-900 dark:text-dark-text">
                  {preview.registros.length}
                </strong>{' '}
                registros listos para confirmar.
              </p>
            )}
          </div>

          <div className="flex flex-col-reverse sm:flex-row sm:flex-wrap items-stretch sm:items-center gap-2 sm:gap-2.5 shrink-0">
            <button
              type="button"
              onClick={onDiscard}
              disabled={isConfirming}
              className="inline-flex items-center justify-center gap-1.5 rounded-lg border border-gris-300 dark:border-dark-border bg-blanco dark:bg-dark-surface hover:border-guindo-800 px-3.5 py-2.5 sm:py-2 text-xs font-semibold text-gris-700 dark:text-dark-muted transition-colors disabled:opacity-60 cursor-pointer"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              <span>Descartar y subir otro</span>
            </button>

            <button
              type="submit"
              disabled={isConfirming || preview.registros.length === 0}
              className="inline-flex items-center justify-center gap-2 rounded-lg bg-guindo-900 hover:bg-guindo-800 dark:bg-guindo-700 dark:hover:bg-guindo-600 text-blanco px-5 py-2.5 sm:py-2 text-xs font-semibold shadow-sm transition-colors disabled:opacity-60 disabled:cursor-not-allowed cursor-pointer"
            >
              {isConfirming ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" />
                  <span>Confirmando carga...</span>
                </>
              ) : (
                <>
                  <CheckCircle2 className="h-4 w-4" />
                  <span>Confirmar y guardar carga</span>
                </>
              )}
            </button>
          </div>
        </form>
      </section>
    </div>
  )
}
