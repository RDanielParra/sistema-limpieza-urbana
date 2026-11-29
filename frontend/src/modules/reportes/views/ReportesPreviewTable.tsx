import {
  AlertCircle,
  AlertTriangle,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  FileSpreadsheet,
  Info,
  Loader2,
  Plus,
  RotateCcw,
  Search,
  Trash2,
} from 'lucide-react'
import { useActionState, useMemo, useState } from 'react'
import {
  clasificarCategoriaDesdeSolicitado,
  extraerFolioDesdeSolicitado,
  MONTHS_ES,
  REPORT_CATEGORIES,
  STANDARD_ACTIVITY_CODES,
  type ConfirmarReporteResponse,
  type PrevisualizarReporteResponse,
  type RegistroPrevisualizacionDto,
} from '../models/reporte.model'
import { reportesService } from '../services/reportes.service'

const STANDARD_CODE_SET = new Set<string>(
  STANDARD_ACTIVITY_CODES.map((a) => a.code),
)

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

function getCustomActivityText(actividades: readonly string[]): string {
  return actividades.filter((code) => !STANDARD_CODE_SET.has(code)).join(', ')
}

function getCategoryStyle(categoria: string): string {
  switch (categoria) {
    case 'CIGA':
      return 'bg-dorado-100/80 dark:bg-dorado-500/15 text-dorado-700 dark:text-dorado-300 border-dorado-500/40'
    case 'OFICIO':
      return 'bg-guindo-100/80 dark:bg-guindo-900/50 text-guindo-900 dark:text-guindo-100 border-guindo-700/30 dark:border-guindo-600/50'
    default:
      return 'bg-gris-100 dark:bg-dark-elevated text-gris-700 dark:text-dark-muted border-gris-300/70 dark:border-dark-border'
  }
}

export function ReportesPreviewTable({
  preview,
  editedCount,
  onUpdateRow,
  onToggleActivity,
  onSetCustomActivity,
  onAddRow,
  onDeleteRow,
  onSetPeriod,
  onConfirmed,
  onDiscard,
}: ReportesPreviewTableProps) {
  const [selectedSheet, setSelectedSheet] = useState<string>('ALL')
  const [searchTerm, setSearchTerm] = useState('')
  const [categoryFilter, setCategoryFilter] = useState<string>('ALL')
  const [showWarnings, setShowWarnings] = useState(false)
  const [expandedCustomIds, setExpandedCustomIds] = useState<
    Record<string, boolean>
  >({})

  const sheets = useMemo(() => {
    const map = new Map<string, number>()
    for (const row of preview.registros) {
      map.set(row.hoja, (map.get(row.hoja) ?? 0) + 1)
    }
    return Array.from(map.entries()).sort(
      ([a], [b]) => (Number(a) || 999) - (Number(b) || 999),
    )
  }, [preview.registros])

  const filteredRows = useMemo(() => {
    const query = searchTerm.trim().toLowerCase()
    return preview.registros.filter((row) => {
      if (selectedSheet !== 'ALL' && row.hoja !== selectedSheet) return false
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
  }, [preview.registros, selectedSheet, categoryFilter, searchTerm])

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

    try {
      const response = await reportesService.confirmarCarga({
        mes: preview.mes,
        anio: preview.anio,
        nombreArchivo: preview.nombreArchivo,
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

      onConfirmed(response)
      return { status: 'success', error: null }
    } catch (err) {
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

  const activeHojaForAdd =
    selectedSheet !== 'ALL' ? selectedSheet : (sheets[0]?.[0] ?? '1')

  return (
    <div className="space-y-5">
      <section className="bg-blanco dark:bg-dark-surface rounded-2xl border border-gris-200 dark:border-dark-border shadow-sm overflow-hidden transition-colors duration-200">
        <div className="h-1.5 bg-gradient-to-r from-guindo-900 via-dorado-500 to-guindo-900 dark:from-guindo-700 dark:via-dorado-400/80 dark:to-guindo-700" />

        <div className="p-5 sm:p-6 space-y-5">
          <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
            <div className="flex items-start gap-3.5 min-w-0">
              <div className="h-11 w-11 rounded-xl bg-guindo-100 dark:bg-guindo-900/50 text-guindo-900 dark:text-dorado-300 border border-guindo-900/15 dark:border-guindo-700/60 flex items-center justify-center shrink-0">
                <FileSpreadsheet className="h-5 w-5" />
              </div>
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="text-[11px] font-semibold uppercase tracking-[0.16em] text-dorado-700 dark:text-dorado-300">
                    Paso 2 de 2 · Revisión y edición
                  </span>
                  {editedCount > 0 && (
                    <span className="px-2 py-0.5 rounded-full text-[11px] font-semibold bg-dorado-100 dark:bg-dorado-500/15 text-dorado-700 dark:text-dorado-300 border border-dorado-500/40">
                      {editedCount} editada(s)
                    </span>
                  )}
                </div>
                <h1 className="text-xl font-bold text-gris-900 dark:text-dark-text truncate">
                  {preview.nombreArchivo}
                </h1>
                <p className="text-xs text-gris-500 dark:text-dark-muted">
                  {preview.totalHojasLeidas} hojas · {preview.registros.length}{' '}
                  registros · Conversión {preview.factorKgPorM3} kg/m³
                </p>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2.5">
              <div className="flex items-center gap-2">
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
                  className="rounded-lg border border-gris-300 dark:border-dark-border bg-blanco dark:bg-dark-canvas px-2.5 py-1.5 text-xs font-semibold text-gris-900 dark:text-dark-text focus:outline-none focus:border-guindo-900 dark:focus:border-dorado-400"
                >
                  <option value="">Seleccionar</option>
                  {MONTHS_ES.map((m) => (
                    <option key={m.value} value={m.value}>
                      {m.label}
                    </option>
                  ))}
                </select>
              </div>

              <div className="flex items-center gap-2">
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
                  className="w-24 rounded-lg border border-gris-300 dark:border-dark-border bg-blanco dark:bg-dark-canvas px-3 py-1.5 text-xs font-semibold tabular-nums text-gris-900 dark:text-dark-text focus:outline-none focus:border-guindo-900 dark:focus:border-dorado-400"
                />
              </div>
            </div>
          </div>

          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
            <div className="rounded-xl bg-gris-100/80 dark:bg-dark-canvas/60 border border-gris-200 dark:border-dark-border px-4 py-3">
              <span className="block text-[11px] font-medium text-gris-500 dark:text-dark-muted">
                Barrido Manual (ml)
              </span>
              <span className="text-lg font-bold tabular-nums text-gris-900 dark:text-dark-text">
                {totals.ml.toLocaleString('es-MX', { maximumFractionDigits: 2 })}
              </span>
            </div>
            <div className="rounded-xl bg-gris-100/80 dark:bg-dark-canvas/60 border border-gris-200 dark:border-dark-border px-4 py-3">
              <span className="block text-[11px] font-medium text-gris-500 dark:text-dark-muted">
                Área atendida (m²)
              </span>
              <span className="text-lg font-bold tabular-nums text-gris-900 dark:text-dark-text">
                {totals.m2.toLocaleString('es-MX', { maximumFractionDigits: 2 })}
              </span>
            </div>
            <div className="rounded-xl bg-gris-100/80 dark:bg-dark-canvas/60 border border-gris-200 dark:border-dark-border px-4 py-3">
              <span className="block text-[11px] font-medium text-gris-500 dark:text-dark-muted">
                Volumen total (m³)
              </span>
              <span className="text-lg font-bold tabular-nums text-gris-900 dark:text-dark-text">
                {totals.m3.toLocaleString('es-MX', { maximumFractionDigits: 2 })}
              </span>
            </div>
            <div className="rounded-xl bg-guindo-50 dark:bg-guindo-900/35 border border-guindo-900/15 dark:border-guindo-700/60 px-4 py-3">
              <span className="block text-[11px] font-medium text-guindo-900 dark:text-dorado-300">
                Peso calculado (kg)
              </span>
              <span className="text-lg font-bold tabular-nums text-guindo-900 dark:text-dark-text">
                {totals.kg.toLocaleString('es-MX', {
                  minimumFractionDigits: 2,
                  maximumFractionDigits: 2,
                })}
              </span>
            </div>
          </div>

          {preview.advertencias.length > 0 && (
            <div className="rounded-xl border border-dorado-500/40 bg-dorado-100/40 dark:bg-dorado-500/10 overflow-hidden">
              <button
                type="button"
                onClick={() => setShowWarnings((prev) => !prev)}
                className="w-full px-4 py-2.5 flex items-center justify-between text-xs font-semibold text-dorado-700 dark:text-dorado-300 cursor-pointer"
              >
                <span className="inline-flex items-center gap-2">
                  <AlertTriangle className="h-4 w-4 shrink-0" />
                  <span>
                    {preview.advertencias.length} aviso(s) del servidor sobre el
                    archivo
                  </span>
                </span>
                {showWarnings ? (
                  <ChevronUp className="h-4 w-4" />
                ) : (
                  <ChevronDown className="h-4 w-4" />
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

      <section className="bg-blanco dark:bg-dark-surface rounded-2xl border border-gris-200 dark:border-dark-border shadow-sm overflow-hidden transition-colors duration-200">
        <div className="px-5 pt-4 pb-3.5 border-b border-gris-200 dark:border-dark-border space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-1.5 overflow-x-auto">
              <button
                type="button"
                onClick={() => setSelectedSheet('ALL')}
                className={`px-3.5 py-1.5 rounded-full text-xs font-semibold whitespace-nowrap transition-colors cursor-pointer ${
                  selectedSheet === 'ALL'
                    ? 'bg-guindo-900 dark:bg-guindo-700 text-blanco shadow-xs'
                    : 'bg-gris-100 dark:bg-dark-elevated text-gris-700 dark:text-dark-muted hover:text-guindo-900 dark:hover:text-dark-text'
                }`}
              >
                Todos ({preview.registros.length})
              </button>
              {sheets.map(([hoja, count]) => (
                <button
                  key={hoja}
                  type="button"
                  onClick={() => setSelectedSheet(hoja)}
                  className={`px-3.5 py-1.5 rounded-full text-xs font-semibold whitespace-nowrap transition-colors cursor-pointer ${
                    selectedSheet === hoja
                      ? 'bg-guindo-900 dark:bg-guindo-700 text-blanco shadow-xs'
                      : 'bg-gris-100 dark:bg-dark-elevated text-gris-700 dark:text-dark-muted hover:text-guindo-900 dark:hover:text-dark-text'
                  }`}
                >
                  Día {hoja} ({count})
                </button>
              ))}
            </div>

            <button
              type="button"
              onClick={() => onAddRow(activeHojaForAdd)}
              className="inline-flex items-center justify-center gap-1.5 rounded-lg border border-dorado-500/60 bg-dorado-100/50 dark:bg-dorado-500/15 hover:bg-dorado-100 dark:hover:bg-dorado-500/25 px-3 py-1.5 text-xs font-semibold text-dorado-700 dark:text-dorado-300 transition-colors cursor-pointer shrink-0"
            >
              <Plus className="h-3.5 w-3.5" />
              <span>Agregar fila (Día {activeHojaForAdd})</span>
            </button>
          </div>

          <div className="flex flex-col md:flex-row md:items-center justify-between gap-2.5">
            <div className="flex flex-1 flex-col sm:flex-row gap-2">
              <div className="relative flex-1 max-w-sm">
                <Search className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-gris-500 dark:text-dark-muted" />
                <input
                  type="text"
                  value={searchTerm}
                  onChange={(e) => setSearchTerm(e.target.value)}
                  placeholder="Buscar ubicación, solicitante o folio..."
                  className="w-full rounded-lg border border-gris-300 dark:border-dark-border bg-blanco dark:bg-dark-canvas pl-8 pr-3 py-1.5 text-xs text-gris-900 dark:text-dark-text placeholder:text-gris-500/70 focus:outline-none focus:border-guindo-900 dark:focus:border-dorado-400"
                />
              </div>

              <select
                aria-label="Filtrar por categoría"
                value={categoryFilter}
                onChange={(e) => setCategoryFilter(e.target.value)}
                className="rounded-lg border border-gris-300 dark:border-dark-border bg-blanco dark:bg-dark-canvas px-3 py-1.5 text-xs font-medium text-gris-800 dark:text-dark-text focus:outline-none focus:border-guindo-900 dark:focus:border-dorado-400"
              >
                <option value="ALL">Todas las categorías</option>
                {REPORT_CATEGORIES.map((cat) => (
                  <option key={cat} value={cat}>
                    {cat}
                  </option>
                ))}
              </select>
            </div>

            <p className="inline-flex items-center gap-1.5 text-[11px] text-gris-500 dark:text-dark-muted">
              <Info className="h-3.5 w-3.5 text-dorado-700 dark:text-dorado-300 shrink-0" />
              <span>Haz clic directamente sobre cualquier dato para editarlo.</span>
            </p>
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse min-w-[1040px]">
            <thead>
              <tr className="bg-gris-100/90 dark:bg-dark-elevated/90 text-[10px] font-bold uppercase tracking-wider text-gris-600 dark:text-dorado-300/90 border-b border-gris-200 dark:border-dark-border">
                <th className="py-3 px-2.5 w-[116px]">Día / Fecha</th>
                <th className="py-3 px-1.5 w-[56px] text-center">Cuad.</th>
                <th className="py-3 px-2.5">Ubicación</th>
                <th className="py-3 px-2 w-[212px] text-center">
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
            <tbody className="divide-y divide-gris-200/80 dark:divide-dark-border/70 text-xs">
              {filteredRows.length === 0 ? (
                <tr>
                  <td
                    colSpan={10}
                    className="py-12 text-center text-sm text-gris-500 dark:text-dark-muted"
                  >
                    No se encontraron registros con los filtros actuales.
                  </td>
                </tr>
              ) : (
                filteredRows.map((row, index) => {
                  const customActivity = getCustomActivityText(row.actividades)
                  const showCustomInput =
                    customActivity.length > 0 ||
                    Boolean(expandedCustomIds[row.idTemporal])
                  const missingUbicacion = !row.ubicacion.trim()

                  return (
                    <tr
                      key={row.idTemporal}
                      className={`group align-middle transition-colors hover:bg-guindo-50/50 dark:hover:bg-dark-elevated/60 ${
                        row.editado
                          ? 'bg-dorado-100/25 dark:bg-dorado-500/[0.07] shadow-[inset_3px_0_0_0_var(--color-dorado-500)]'
                          : index % 2 === 1
                            ? 'bg-gris-100/35 dark:bg-dark-canvas/25'
                            : ''
                      }`}
                    >
                      <td className="py-3 px-2.5">
                        <div className="flex flex-col gap-1">
                          <span className="inline-flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-wide text-guindo-900 dark:text-dorado-300">
                            <span>Día {row.hoja}</span>
                            {row.editado && (
                              <span className="px-1.5 py-px rounded-full bg-dorado-500/20 text-dorado-700 dark:text-dorado-300 text-[9px]">
                                Editada
                              </span>
                            )}
                          </span>
                          <input
                            type="date"
                            aria-label={`Fecha fila Día ${row.hoja}`}
                            value={row.fecha ?? ''}
                            onChange={(e) =>
                              onUpdateRow(row.idTemporal, {
                                fecha: e.target.value || null,
                              })
                            }
                            className="w-full rounded-md border border-transparent hover:border-gris-300 dark:hover:border-dark-border focus:border-guindo-900 dark:focus:border-dorado-400 bg-transparent focus:bg-blanco dark:focus:bg-dark-canvas px-1 py-0.5 text-[11px] text-gris-600 dark:text-dark-muted focus:text-gris-900 dark:focus:text-dark-text focus:outline-none transition-colors"
                          />
                        </div>
                      </td>

                      <td className="py-3 px-1.5 text-center">
                        <select
                          aria-label="Número de cuadrilla"
                          value={row.noCuadrilla ?? ''}
                          onChange={(e) =>
                            onUpdateRow(row.idTemporal, {
                              noCuadrilla: e.target.value
                                ? Number(e.target.value)
                                : null,
                            })
                          }
                          className={`w-11 h-8 rounded-full border text-xs text-center font-bold tabular-nums focus:outline-none focus:ring-2 focus:ring-dorado-500/30 transition-colors cursor-pointer ${
                            row.noCuadrilla === null
                              ? 'border-dashed border-dorado-500/70 bg-dorado-100/40 dark:bg-dorado-500/10 text-dorado-700 dark:text-dorado-300'
                              : 'border-gris-200 dark:border-dark-border bg-gris-100/80 dark:bg-dark-elevated text-gris-900 dark:text-dark-text hover:border-dorado-500'
                          }`}
                        >
                          <option value="">—</option>
                          {Array.from({ length: 15 }, (_, idx) => idx + 1).map(
                            (num) => (
                              <option key={num} value={num}>
                                {num}
                              </option>
                            ),
                          )}
                        </select>
                      </td>

                      <td className="py-3 px-2.5">
                        <input
                          type="text"
                          aria-label="Ubicación"
                          value={row.ubicacion}
                          onChange={(e) =>
                            onUpdateRow(row.idTemporal, {
                              ubicacion: e.target.value,
                            })
                          }
                          placeholder="Escribe la calle, colonia o referencia..."
                          className={`w-full rounded-lg border px-2 py-1.5 text-xs font-medium text-gris-900 dark:text-dark-text placeholder:text-gris-500/60 focus:outline-none transition-colors ${
                            missingUbicacion
                              ? 'border-guindo-700/70 bg-guindo-50/70 dark:bg-guindo-950/50'
                              : 'border-transparent hover:border-gris-300 dark:hover:border-dark-border focus:border-guindo-900 dark:focus:border-dorado-400 bg-transparent focus:bg-blanco dark:focus:bg-dark-canvas'
                          }`}
                        />
                      </td>

                      <td className="py-3 px-2">
                        <div className="space-y-1.5">
                          <div className="flex items-center justify-center gap-1">
                            {STANDARD_ACTIVITY_CODES.map((act) => {
                              const checked = row.actividades.includes(act.code)
                              return (
                                <button
                                  key={act.code}
                                  type="button"
                                  title={`${act.code} — ${act.label} (clic para cambiar)`}
                                  onClick={() =>
                                    onToggleActivity(row.idTemporal, act.code)
                                  }
                                  className={`h-6 w-6.5 rounded-md text-[10px] font-bold transition-all cursor-pointer ${
                                    checked
                                      ? 'bg-guindo-900 dark:bg-guindo-700 text-blanco shadow-xs'
                                      : 'bg-gris-100/80 dark:bg-dark-elevated/60 text-gris-500 dark:text-dark-muted opacity-40 hover:opacity-100 hover:text-guindo-900 dark:hover:text-dorado-300'
                                  }`}
                                >
                                  {act.code}
                                </button>
                              )
                            })}
                          </div>

                          {showCustomInput ? (
                            <input
                              type="text"
                              aria-label="Actividad especial"
                              value={customActivity}
                              onChange={(e) =>
                                onSetCustomActivity(
                                  row.idTemporal,
                                  e.target.value,
                                )
                              }
                              onBlur={() => {
                                if (!customActivity.trim()) {
                                  setExpandedCustomIds((prev) => ({
                                    ...prev,
                                    [row.idTemporal]: false,
                                  }))
                                }
                              }}
                              placeholder="Ej. Animal Muerto"
                              className="w-full rounded-md border border-dorado-500/50 bg-dorado-100/40 dark:bg-dorado-500/10 px-2 py-0.5 text-[11px] font-medium text-dorado-700 dark:text-dorado-300 placeholder:text-gris-500/60 focus:outline-none focus:border-dorado-500"
                            />
                          ) : (
                            <div className="text-center">
                              <button
                                type="button"
                                onClick={() =>
                                  setExpandedCustomIds((prev) => ({
                                    ...prev,
                                    [row.idTemporal]: true,
                                  }))
                                }
                                className="text-[10px] font-medium text-gris-500 dark:text-dark-muted opacity-0 group-hover:opacity-100 focus:opacity-100 hover:text-dorado-700 dark:hover:text-dorado-300 transition-opacity cursor-pointer"
                              >
                                + Actividad especial
                              </button>
                            </div>
                          )}
                        </div>
                      </td>

                      <td className="py-3 px-2.5">
                        <div className="space-y-1">
                          <input
                            type="text"
                            aria-label="Solicitó"
                            value={row.solicitadoRaw}
                            onChange={(e) => {
                              const nextText = e.target.value
                              onUpdateRow(row.idTemporal, {
                                solicitadoRaw: nextText,
                                categoria:
                                  clasificarCategoriaDesdeSolicitado(nextText),
                                numeroOficio:
                                  extraerFolioDesdeSolicitado(nextText),
                              })
                            }}
                            placeholder="Lic. ..., CIGA: ..., Oficio: ..."
                            className="w-full rounded-md border border-transparent hover:border-gris-300 dark:hover:border-dark-border focus:border-guindo-900 dark:focus:border-dorado-400 bg-transparent focus:bg-blanco dark:focus:bg-dark-canvas px-1.5 py-0.5 text-xs font-medium text-gris-800 dark:text-dark-text focus:outline-none transition-colors"
                          />

                          <div className="flex items-center gap-1.5 pl-1">
                            <select
                              aria-label="Categoría"
                              value={row.categoria}
                              onChange={(e) =>
                                onUpdateRow(row.idTemporal, {
                                  categoria: e.target.value,
                                })
                              }
                              className={`rounded-full border px-2 py-0.5 text-[10px] font-semibold focus:outline-none cursor-pointer transition-colors ${getCategoryStyle(
                                row.categoria,
                              )}`}
                            >
                              {REPORT_CATEGORIES.map((cat) => (
                                <option
                                  key={cat}
                                  value={cat}
                                  className="bg-blanco dark:bg-dark-surface text-gris-900 dark:text-dark-text"
                                >
                                  {cat}
                                </option>
                              ))}
                            </select>

                            <input
                              type="text"
                              aria-label="Folio u oficio"
                              value={row.numeroOficio ?? ''}
                              onChange={(e) =>
                                onUpdateRow(row.idTemporal, {
                                  numeroOficio: e.target.value || null,
                                })
                              }
                              placeholder="Folio"
                              className={`min-w-0 flex-1 rounded-md border px-1.5 py-0.5 text-[10px] font-medium focus:outline-none transition-colors ${
                                row.numeroOficio
                                  ? 'border-transparent hover:border-gris-300 dark:hover:border-dark-border focus:border-dorado-500 bg-transparent focus:bg-blanco dark:focus:bg-dark-canvas text-gris-600 dark:text-dark-muted'
                                  : 'border-transparent opacity-0 group-hover:opacity-100 focus:opacity-100 hover:border-gris-300 dark:hover:border-dark-border focus:border-dorado-500 bg-transparent focus:bg-blanco dark:focus:bg-dark-canvas text-gris-500 dark:text-dark-muted'
                              }`}
                            />
                          </div>
                        </div>
                      </td>

                      <td className="py-3 px-1.5">
                        <input
                          type="number"
                          inputMode="decimal"
                          min={0}
                          step="any"
                          aria-label="Barrido Manual ml"
                          value={row.ml}
                          onChange={(e) =>
                            onUpdateRow(row.idTemporal, {
                              ml: Math.max(0, Number(e.target.value) || 0),
                            })
                          }
                          className={`w-full rounded-md border border-transparent hover:border-gris-300 dark:hover:border-dark-border focus:border-guindo-900 dark:focus:border-dorado-400 bg-transparent focus:bg-blanco dark:focus:bg-dark-canvas px-1.5 py-1 text-xs text-right tabular-nums focus:outline-none transition-colors ${
                            row.ml === 0
                              ? 'text-gris-500/45 dark:text-dark-muted/35 focus:text-gris-900 dark:focus:text-dark-text'
                              : 'font-semibold text-gris-900 dark:text-dark-text'
                          }`}
                        />
                      </td>

                      <td className="py-3 px-1.5">
                        <input
                          type="number"
                          inputMode="decimal"
                          min={0}
                          step="any"
                          aria-label="Área m2"
                          value={row.m2}
                          onChange={(e) =>
                            onUpdateRow(row.idTemporal, {
                              m2: Math.max(0, Number(e.target.value) || 0),
                            })
                          }
                          className={`w-full rounded-md border border-transparent hover:border-gris-300 dark:hover:border-dark-border focus:border-guindo-900 dark:focus:border-dorado-400 bg-transparent focus:bg-blanco dark:focus:bg-dark-canvas px-1.5 py-1 text-xs text-right tabular-nums focus:outline-none transition-colors ${
                            row.m2 === 0
                              ? 'text-gris-500/45 dark:text-dark-muted/35 focus:text-gris-900 dark:focus:text-dark-text'
                              : 'font-semibold text-gris-900 dark:text-dark-text'
                          }`}
                        />
                      </td>

                      <td className="py-3 px-1.5">
                        <input
                          type="number"
                          inputMode="decimal"
                          min={0}
                          step="any"
                          aria-label="Metros cúbicos m3"
                          value={row.m3}
                          onChange={(e) =>
                            onUpdateRow(row.idTemporal, {
                              m3: Math.max(0, Number(e.target.value) || 0),
                            })
                          }
                          className={`w-full rounded-md border border-transparent hover:border-gris-300 dark:hover:border-dark-border focus:border-guindo-900 dark:focus:border-dorado-400 bg-transparent focus:bg-blanco dark:focus:bg-dark-canvas px-1.5 py-1 text-xs text-right tabular-nums focus:outline-none transition-colors ${
                            row.m3 === 0
                              ? 'text-gris-500/45 dark:text-dark-muted/35 focus:text-gris-900 dark:focus:text-dark-text'
                              : 'font-bold text-gris-900 dark:text-dark-text'
                          }`}
                        />
                      </td>

                      <td className="py-3 px-2.5 text-right">
                        <span
                          title={`Calculado automáticamente: ${row.m3} m³ × ${preview.factorKgPorM3} kg/m³`}
                          className="font-bold tabular-nums text-guindo-900 dark:text-dorado-300 whitespace-nowrap"
                        >
                          {row.kg.toLocaleString('es-MX', {
                            minimumFractionDigits: 0,
                            maximumFractionDigits: 2,
                          })}
                        </span>
                      </td>

                      <td className="py-3 px-1 text-center">
                        <button
                          type="button"
                          onClick={() => onDeleteRow(row.idTemporal)}
                          aria-label="Eliminar registro"
                          title="Eliminar registro"
                          className="p-1.5 rounded-md text-gris-500 dark:text-dark-muted opacity-35 group-hover:opacity-100 focus:opacity-100 hover:text-guindo-900 dark:hover:text-guindo-100 hover:bg-guindo-50 dark:hover:bg-guindo-900/40 transition-all cursor-pointer"
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      </td>
                    </tr>
                  )
                })
              )}
            </tbody>
          </table>
        </div>

        <div className="px-5 py-2.5 border-t border-gris-200/70 dark:border-dark-border/70 bg-gris-100/40 dark:bg-dark-canvas/40 flex flex-wrap items-center gap-x-4 gap-y-1 text-[11px] text-gris-500 dark:text-dark-muted">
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
          className="px-5 py-4 bg-gris-100/70 dark:bg-dark-elevated/60 border-t border-gris-200 dark:border-dark-border flex flex-col sm:flex-row sm:items-center justify-between gap-4"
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
              <p className="text-gris-600 dark:text-dark-muted">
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

          <div className="flex flex-wrap items-center gap-2.5 shrink-0">
            <button
              type="button"
              onClick={onDiscard}
              disabled={isConfirming}
              className="inline-flex items-center gap-1.5 rounded-lg border border-gris-300 dark:border-dark-border bg-blanco dark:bg-dark-surface hover:border-guindo-800 px-3.5 py-2 text-xs font-semibold text-gris-700 dark:text-dark-muted transition-colors disabled:opacity-60 cursor-pointer"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              <span>Descartar y subir otro</span>
            </button>

            <button
              type="submit"
              disabled={isConfirming || preview.registros.length === 0}
              className="inline-flex items-center gap-2 rounded-lg bg-guindo-900 hover:bg-guindo-800 dark:bg-guindo-700 dark:hover:bg-guindo-600 text-blanco px-5 py-2 text-xs font-semibold shadow-sm transition-colors disabled:opacity-60 disabled:cursor-not-allowed cursor-pointer"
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
