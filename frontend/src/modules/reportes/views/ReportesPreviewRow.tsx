import { Trash2 } from 'lucide-react'
import { memo, useEffect, useRef, useState } from 'react'
import {
  calcularKgDesdeM3,
  clasificarCategoriaDesdeSolicitado,
  extraerFolioDesdeSolicitado,
  REPORT_CATEGORIES,
  STANDARD_ACTIVITY_CODES,
  type RegistroPrevisualizacionDto,
} from '../models/reporte.model'

const STANDARD_CODE_SET = new Set<string>(
  STANDARD_ACTIVITY_CODES.map((a) => a.code),
)

const CUADRILLA_OPTIONS = Array.from({ length: 15 }, (_, idx) => idx + 1)

const TEXT_COMMIT_DELAY_MS = 220
const NUMBER_COMMIT_DELAY_MS = 180

function getCustomActivityText(actividades: readonly string[]): string {
  return actividades
    .filter((code) => !STANDARD_CODE_SET.has(code.trim().toUpperCase()))
    .join(', ')
}

function getCategoryStyle(categoria: string): string {
  switch (categoria) {
    case 'CIGA':
      return 'bg-dorado-100/80 dark:bg-dorado-500/15 text-dorado-700 dark:text-dorado-300 border-dorado-500/40'
    case 'OFICIO':
      return 'bg-guindo-100/80 dark:bg-guindo-900/50 text-guindo-900 dark:text-guindo-100 border-guindo-700/30 dark:border-guindo-600/50'
    default:
      return 'bg-gris-100 dark:bg-dark-elevated text-gris-700 dark:text-dark-muted border-gris-300 dark:border-dark-border'
  }
}

export interface ReportesPreviewRowProps {
  row: RegistroPrevisualizacionDto
  isAlt: boolean
  factorKgPorM3: number
  onUpdateRow: (
    idTemporal: string,
    changes: Partial<Omit<RegistroPrevisualizacionDto, 'idTemporal' | 'kg'>>,
  ) => void
  onToggleActivity: (idTemporal: string, code: string) => void
  onSetCustomActivity: (idTemporal: string, customText: string) => void
  onDeleteRow: (idTemporal: string) => void
}

function ReportesPreviewRowComponent({
  row,
  isAlt,
  factorKgPorM3,
  onUpdateRow,
  onToggleActivity,
  onSetCustomActivity,
  onDeleteRow,
}: ReportesPreviewRowProps) {
  const customActivityFromRow = getCustomActivityText(row.actividades)

  const [isCustomExpanded, setIsCustomExpanded] = useState(false)

  // Borradores locales para edición fluida sin despachar al reducer en cada tecla
  const [ubicacionDraft, setUbicacionDraft] = useState(row.ubicacion)
  const [prevUbicacion, setPrevUbicacion] = useState(row.ubicacion)

  const [solicitadoDraft, setSolicitadoDraft] = useState(row.solicitadoRaw)
  const [prevSolicitado, setPrevSolicitado] = useState(row.solicitadoRaw)

  const [oficioDraft, setOficioDraft] = useState(row.numeroOficio ?? '')
  const [prevOficio, setPrevOficio] = useState(row.numeroOficio ?? '')

  const [customDraft, setCustomDraft] = useState(customActivityFromRow)
  const [prevCustom, setPrevCustom] = useState(customActivityFromRow)

  const [mlDraft, setMlDraft] = useState(String(row.ml))
  const [prevMl, setPrevMl] = useState(row.ml)

  const [m2Draft, setM2Draft] = useState(String(row.m2))
  const [prevM2, setPrevM2] = useState(row.m2)

  const [m3Draft, setM3Draft] = useState(String(row.m3))
  const [prevM3, setPrevM3] = useState(row.m3)

  // Sincronización segura si el valor cambia desde fuera (ej. auto-clasificación o reset)
  if (prevUbicacion !== row.ubicacion) {
    setPrevUbicacion(row.ubicacion)
    setUbicacionDraft(row.ubicacion)
  }
  if (prevSolicitado !== row.solicitadoRaw) {
    setPrevSolicitado(row.solicitadoRaw)
    setSolicitadoDraft(row.solicitadoRaw)
  }
  const normalizedOficio = row.numeroOficio ?? ''
  if (prevOficio !== normalizedOficio) {
    setPrevOficio(normalizedOficio)
    setOficioDraft(normalizedOficio)
  }
  if (prevCustom !== customActivityFromRow) {
    setPrevCustom(customActivityFromRow)
    setCustomDraft(customActivityFromRow)
  }
  if (prevMl !== row.ml) {
    setPrevMl(row.ml)
    setMlDraft(String(row.ml))
  }
  if (prevM2 !== row.m2) {
    setPrevM2(row.m2)
    setM2Draft(String(row.m2))
  }
  if (prevM3 !== row.m3) {
    setPrevM3(row.m3)
    setM3Draft(String(row.m3))
  }

  const timersRef = useRef<Record<string, number>>({})

  const clearTimer = (key: string) => {
    const existing = timersRef.current[key]
    if (existing !== undefined) {
      window.clearTimeout(existing)
      delete timersRef.current[key]
    }
  }

  const scheduleCommit = (key: string, delayMs: number, fn: () => void) => {
    clearTimer(key)
    timersRef.current[key] = window.setTimeout(() => {
      delete timersRef.current[key]
      fn()
    }, delayMs)
  }

  useEffect(() => {
    const timers = timersRef.current
    return () => {
      for (const timerId of Object.values(timers)) {
        window.clearTimeout(timerId)
      }
    }
  }, [])

  const commitUbicacion = (value: string) => {
    clearTimer('ubicacion')
    if (value !== row.ubicacion) {
      onUpdateRow(row.idTemporal, { ubicacion: value })
    }
  }

  const commitSolicitado = (value: string) => {
    clearTimer('solicitado')
    if (value !== row.solicitadoRaw) {
      onUpdateRow(row.idTemporal, {
        solicitadoRaw: value,
        categoria: clasificarCategoriaDesdeSolicitado(value),
        numeroOficio: extraerFolioDesdeSolicitado(value),
      })
    }
  }

  const commitOficio = (value: string) => {
    clearTimer('oficio')
    const nextVal = value || null
    if (nextVal !== row.numeroOficio) {
      onUpdateRow(row.idTemporal, { numeroOficio: nextVal })
    }
  }

  const commitCustomActivity = (value: string) => {
    clearTimer('custom')
    if (value.trim() !== customActivityFromRow) {
      onSetCustomActivity(row.idTemporal, value)
    }
  }

  const parseNonNegative = (raw: string): number => {
    const num = Number(raw)
    return Number.isFinite(num) && num > 0 ? num : 0
  }

  const commitNumber = (field: 'ml' | 'm2' | 'm3', raw: string) => {
    clearTimer(field)
    const parsed = parseNonNegative(raw)
    if (parsed !== row[field]) {
      onUpdateRow(row.idTemporal, { [field]: parsed })
    }
  }

  const showCustomInput = customDraft.length > 0 || isCustomExpanded
  const missingUbicacion = !ubicacionDraft.trim()
  const previewM3 = parseNonNegative(m3Draft)
  const displayedKg =
    previewM3 === row.m3
      ? row.kg
      : calcularKgDesdeM3(previewM3, factorKgPorM3)

  return (
    <tr
      className={`group align-middle transition-colors hover:bg-guindo-50/50 dark:hover:bg-dark-elevated/60 ${
        row.editado
          ? 'bg-dorado-100/25 dark:bg-dorado-500/[0.07] shadow-[inset_3px_0_0_0_var(--color-dorado-500)]'
          : isAlt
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
              noCuadrilla: e.target.value ? Number(e.target.value) : null,
            })
          }
          className={`w-11 h-8 rounded-full border text-xs text-center font-bold tabular-nums focus:outline-none focus:ring-2 focus:ring-dorado-500/30 transition-colors cursor-pointer ${
            row.noCuadrilla === null
              ? 'border-dashed border-dorado-500/70 bg-dorado-100/40 dark:bg-dorado-500/10 text-dorado-700 dark:text-dorado-300'
              : 'border-gris-300 dark:border-dark-border bg-gris-100/80 dark:bg-dark-elevated text-gris-900 dark:text-dark-text hover:border-dorado-500'
          }`}
        >
          <option value="">—</option>
          {CUADRILLA_OPTIONS.map((num) => (
            <option key={num} value={num}>
              {num}
            </option>
          ))}
        </select>
      </td>

      <td className="py-3 px-2.5">
        <input
          type="text"
          aria-label="Ubicación"
          value={ubicacionDraft}
          onChange={(e) => {
            const next = e.target.value
            setUbicacionDraft(next)
            scheduleCommit('ubicacion', TEXT_COMMIT_DELAY_MS, () =>
              onUpdateRow(row.idTemporal, { ubicacion: next }),
            )
          }}
          onBlur={() => commitUbicacion(ubicacionDraft)}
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
          <div className="flex flex-wrap items-center justify-center gap-1">
            {STANDARD_ACTIVITY_CODES.map((act) => {
              const checked = row.actividades.some(
                (item) => item.trim().toUpperCase() === act.code,
              )
              return (
                <button
                  key={act.code}
                  type="button"
                  title={`${act.code} — ${act.label} (clic para cambiar)`}
                  onClick={() => onToggleActivity(row.idTemporal, act.code)}
                  className={`h-6 w-6.5 rounded-md text-[10px] font-bold transition-all cursor-pointer ${
                    checked
                      ? 'bg-guindo-900 dark:bg-guindo-700 text-blanco shadow-xs'
                      : 'bg-gris-100/80 dark:bg-dark-elevated/60 text-gris-500 dark:text-dark-muted opacity-45 hover:opacity-100 hover:text-guindo-900 dark:hover:text-dorado-300'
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
              list="slu-special-activities-list"
              aria-label="Actividad especial"
              value={customDraft}
              onChange={(e) => {
                const next = e.target.value
                setCustomDraft(next)
                scheduleCommit('custom', TEXT_COMMIT_DELAY_MS, () =>
                  onSetCustomActivity(row.idTemporal, next),
                )
              }}
              onBlur={() => {
                commitCustomActivity(customDraft)
                if (!customDraft.trim()) {
                  setIsCustomExpanded(false)
                }
              }}
              placeholder="Ej. Animal Muerto"
              className="w-full rounded-md border border-dorado-500/50 bg-dorado-100/40 dark:bg-dorado-500/10 px-2 py-0.5 text-[11px] font-medium text-dorado-700 dark:text-dorado-300 placeholder:text-gris-500/60 focus:outline-none focus:border-dorado-500"
            />
          ) : (
            <div className="text-center">
              <button
                type="button"
                onClick={() => setIsCustomExpanded(true)}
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
            value={solicitadoDraft}
            onChange={(e) => {
              const nextText = e.target.value
              setSolicitadoDraft(nextText)
              scheduleCommit('solicitado', TEXT_COMMIT_DELAY_MS, () =>
                onUpdateRow(row.idTemporal, {
                  solicitadoRaw: nextText,
                  categoria: clasificarCategoriaDesdeSolicitado(nextText),
                  numeroOficio: extraerFolioDesdeSolicitado(nextText),
                }),
              )
            }}
            onBlur={() => commitSolicitado(solicitadoDraft)}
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
              {!(REPORT_CATEGORIES as readonly string[]).includes(row.categoria) &&
                row.categoria && (
                  <option
                    value={row.categoria}
                    className="bg-blanco dark:bg-dark-surface text-gris-900 dark:text-dark-text"
                  >
                    {row.categoria}
                  </option>
                )}
            </select>

            <input
              type="text"
              aria-label="Folio u oficio"
              value={oficioDraft}
              onChange={(e) => {
                const next = e.target.value
                setOficioDraft(next)
                scheduleCommit('oficio', TEXT_COMMIT_DELAY_MS, () =>
                  onUpdateRow(row.idTemporal, {
                    numeroOficio: next || null,
                  }),
                )
              }}
              onBlur={() => commitOficio(oficioDraft)}
              placeholder="Folio"
              className={`min-w-0 flex-1 rounded-md border px-1.5 py-0.5 text-[10px] font-medium focus:outline-none transition-colors ${
                oficioDraft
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
          value={mlDraft}
          onChange={(e) => {
            const next = e.target.value
            setMlDraft(next)
            scheduleCommit('ml', NUMBER_COMMIT_DELAY_MS, () =>
              onUpdateRow(row.idTemporal, { ml: parseNonNegative(next) }),
            )
          }}
          onBlur={() => {
            commitNumber('ml', mlDraft)
            setMlDraft(String(parseNonNegative(mlDraft)))
          }}
          className={`w-full rounded-md border border-transparent hover:border-gris-300 dark:hover:border-dark-border focus:border-guindo-900 dark:focus:border-dorado-400 bg-transparent focus:bg-blanco dark:focus:bg-dark-canvas px-1.5 py-1 text-xs text-right tabular-nums focus:outline-none transition-colors ${
            parseNonNegative(mlDraft) === 0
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
          value={m2Draft}
          onChange={(e) => {
            const next = e.target.value
            setM2Draft(next)
            scheduleCommit('m2', NUMBER_COMMIT_DELAY_MS, () =>
              onUpdateRow(row.idTemporal, { m2: parseNonNegative(next) }),
            )
          }}
          onBlur={() => {
            commitNumber('m2', m2Draft)
            setM2Draft(String(parseNonNegative(m2Draft)))
          }}
          className={`w-full rounded-md border border-transparent hover:border-gris-300 dark:hover:border-dark-border focus:border-guindo-900 dark:focus:border-dorado-400 bg-transparent focus:bg-blanco dark:focus:bg-dark-canvas px-1.5 py-1 text-xs text-right tabular-nums focus:outline-none transition-colors ${
            parseNonNegative(m2Draft) === 0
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
          value={m3Draft}
          onChange={(e) => {
            const next = e.target.value
            setM3Draft(next)
            scheduleCommit('m3', NUMBER_COMMIT_DELAY_MS, () =>
              onUpdateRow(row.idTemporal, { m3: parseNonNegative(next) }),
            )
          }}
          onBlur={() => {
            commitNumber('m3', m3Draft)
            setM3Draft(String(parseNonNegative(m3Draft)))
          }}
          className={`w-full rounded-md border border-transparent hover:border-gris-300 dark:hover:border-dark-border focus:border-guindo-900 dark:focus:border-dorado-400 bg-transparent focus:bg-blanco dark:focus:bg-dark-canvas px-1.5 py-1 text-xs text-right tabular-nums focus:outline-none transition-colors ${
            previewM3 === 0
              ? 'text-gris-500/45 dark:text-dark-muted/35 focus:text-gris-900 dark:focus:text-dark-text'
              : 'font-bold text-gris-900 dark:text-dark-text'
          }`}
        />
      </td>

      <td className="py-3 px-2.5 text-right">
        <span
          title={`Calculado automáticamente: ${previewM3} m³ × ${factorKgPorM3} kg/m³`}
          className="font-bold tabular-nums text-guindo-900 dark:text-dorado-300 whitespace-nowrap"
        >
          {displayedKg.toLocaleString('es-MX', {
            minimumFractionDigits: 0,
            maximumFractionDigits: 2,
          })}
        </span>
      </td>

      <td className="py-3 px-1 text-center">
        <button
          type="button"
          onClick={() => {
            for (const key of Object.keys(timersRef.current)) {
              clearTimer(key)
            }
            onDeleteRow(row.idTemporal)
          }}
          aria-label="Eliminar registro"
          title="Eliminar registro"
          className="p-1.5 rounded-md text-gris-500 dark:text-dark-muted opacity-35 group-hover:opacity-100 focus:opacity-100 hover:text-guindo-900 dark:hover:text-guindo-100 hover:bg-guindo-50 dark:hover:bg-guindo-900/40 transition-all cursor-pointer"
        >
          <Trash2 className="h-4 w-4" />
        </button>
      </td>
    </tr>
  )
}

export const ReportesPreviewRow = memo(ReportesPreviewRowComponent)
