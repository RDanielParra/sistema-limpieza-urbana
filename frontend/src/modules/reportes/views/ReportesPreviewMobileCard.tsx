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

export interface ReportesPreviewMobileCardProps {
  row: RegistroPrevisualizacionDto
  factorKgPorM3: number
  onUpdateRow: (
    idTemporal: string,
    changes: Partial<Omit<RegistroPrevisualizacionDto, 'idTemporal' | 'kg'>>,
  ) => void
  onToggleActivity: (idTemporal: string, code: string) => void
  onSetCustomActivity: (idTemporal: string, customText: string) => void
  onDeleteRow: (idTemporal: string) => void
}

function ReportesPreviewMobileCardComponent({
  row,
  factorKgPorM3,
  onUpdateRow,
  onToggleActivity,
  onSetCustomActivity,
  onDeleteRow,
}: ReportesPreviewMobileCardProps) {
  const customActivityFromRow = getCustomActivityText(row.actividades)
  const [isCustomExpanded, setIsCustomExpanded] = useState(false)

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

  const parseNonNegative = (raw: string): number => {
    const num = Number(raw)
    return Number.isFinite(num) && num > 0 ? num : 0
  }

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
    <article
      className={`rounded-xl border p-3.5 space-y-3 transition-colors ${
        row.editado
          ? 'border-dorado-500/70 bg-dorado-100/20 dark:bg-dorado-500/[0.08]'
          : 'border-gris-300 dark:border-dark-border bg-blanco dark:bg-dark-surface'
      }`}
    >
      {/* Cabecera: Día, Fecha, Cuadrilla y Eliminar */}
      <div className="flex items-center justify-between gap-2 pb-2.5 border-b border-gris-200 dark:border-dark-border">
        <div className="flex items-center gap-1.5 flex-wrap min-w-0">
          <span className="px-2 py-0.5 rounded-md bg-guindo-100 dark:bg-guindo-900/50 text-guindo-900 dark:text-dorado-300 text-[11px] font-bold uppercase tracking-wide">
            Día {row.hoja}
          </span>
          {row.editado && (
            <span className="px-2 py-0.5 rounded-full bg-dorado-500/20 text-dorado-700 dark:text-dorado-300 text-[10px] font-semibold">
              Editada
            </span>
          )}
        </div>

        <button
          type="button"
          onClick={() => {
            for (const key of Object.keys(timersRef.current)) {
              clearTimer(key)
            }
            onDeleteRow(row.idTemporal)
          }}
          aria-label="Eliminar registro"
          className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-gris-300 dark:border-dark-border bg-gris-100/70 dark:bg-dark-elevated text-gris-700 dark:text-dark-muted hover:text-guindo-900 dark:hover:text-guindo-100 hover:border-guindo-700/50 text-[11px] font-semibold cursor-pointer shrink-0"
        >
          <Trash2 className="h-3.5 w-3.5" />
          <span>Eliminar</span>
        </button>
      </div>

      {/* Fecha + Cuadrilla */}
      <div className="grid grid-cols-12 gap-2.5">
        <div className="col-span-7 space-y-1">
          <label className="block text-[10px] font-bold uppercase tracking-wider text-gris-500 dark:text-dark-muted">
            Fecha
          </label>
          <input
            type="date"
            aria-label={`Fecha fila Día ${row.hoja}`}
            value={row.fecha ?? ''}
            onChange={(e) =>
              onUpdateRow(row.idTemporal, {
                fecha: e.target.value || null,
              })
            }
            className="w-full rounded-lg border border-gris-300 dark:border-dark-border bg-gris-100/40 dark:bg-dark-canvas px-2.5 py-2 text-sm text-gris-900 dark:text-dark-text focus:outline-none focus:border-guindo-900 dark:focus:border-dorado-400"
          />
        </div>

        <div className="col-span-5 space-y-1">
          <label className="block text-[10px] font-bold uppercase tracking-wider text-gris-500 dark:text-dark-muted">
            Cuadrilla
          </label>
          <select
            aria-label="Número de cuadrilla"
            value={row.noCuadrilla ?? ''}
            onChange={(e) =>
              onUpdateRow(row.idTemporal, {
                noCuadrilla: e.target.value ? Number(e.target.value) : null,
              })
            }
            className={`w-full rounded-lg border px-2.5 py-2 text-sm font-bold tabular-nums focus:outline-none focus:border-guindo-900 dark:focus:border-dorado-400 ${
              row.noCuadrilla === null
                ? 'border-dashed border-dorado-500/70 bg-dorado-100/40 dark:bg-dorado-500/10 text-dorado-700 dark:text-dorado-300'
                : 'border-gris-300 dark:border-dark-border bg-gris-100/40 dark:bg-dark-canvas text-gris-900 dark:text-dark-text'
            }`}
          >
            <option value="">Sin asignar</option>
            {CUADRILLA_OPTIONS.map((num) => (
              <option key={num} value={num}>
                Cuadrilla {num}
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* Ubicación */}
      <div className="space-y-1">
        <label className="block text-[10px] font-bold uppercase tracking-wider text-gris-500 dark:text-dark-muted">
          Ubicación
        </label>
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
          placeholder="Calle, colonia o referencia..."
          className={`w-full rounded-lg border px-3 py-2 text-base sm:text-sm font-medium text-gris-900 dark:text-dark-text placeholder:text-gris-500/65 focus:outline-none transition-colors ${
            missingUbicacion
              ? 'border-guindo-700/80 bg-guindo-50/70 dark:bg-guindo-950/50'
              : 'border-gris-300 dark:border-dark-border bg-blanco dark:bg-dark-canvas focus:border-guindo-900 dark:focus:border-dorado-400'
          }`}
        />
      </div>

      {/* Actividades */}
      <div className="space-y-1.5">
        <div className="flex items-center justify-between gap-2">
          <span className="text-[10px] font-bold uppercase tracking-wider text-gris-500 dark:text-dark-muted">
            Acciones realizadas
          </span>
          {!showCustomInput && (
            <button
              type="button"
              onClick={() => setIsCustomExpanded(true)}
              className="text-[11px] font-semibold text-dorado-700 dark:text-dorado-300 hover:underline cursor-pointer"
            >
              + Actividad especial
            </button>
          )}
        </div>

        <div className="flex flex-wrap gap-1.5">
          {STANDARD_ACTIVITY_CODES.map((act) => {
            const checked = row.actividades.some(
              (item) => item.trim().toUpperCase() === act.code,
            )
            return (
              <button
                key={act.code}
                type="button"
                title={`${act.code} — ${act.label}`}
                onClick={() => onToggleActivity(row.idTemporal, act.code)}
                className={`h-9 min-w-[40px] px-2.5 rounded-lg text-xs font-bold transition-all active:scale-95 cursor-pointer ${
                  checked
                    ? 'bg-guindo-900 dark:bg-guindo-700 text-blanco shadow-xs'
                    : 'bg-gris-100 dark:bg-dark-elevated text-gris-700 dark:text-dark-muted border border-gris-300 dark:border-dark-border'
                }`}
              >
                {act.code}
              </button>
            )
          })}
        </div>

        {showCustomInput && (
          <input
            type="text"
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
            placeholder="Actividad especial (ej. Animal Muerto)"
            className="w-full rounded-lg border border-dorado-500/50 bg-dorado-100/40 dark:bg-dorado-500/10 px-3 py-2 text-sm font-medium text-dorado-700 dark:text-dorado-300 placeholder:text-gris-500/70 focus:outline-none focus:border-dorado-500"
          />
        )}
      </div>

      {/* Solicitó, Categoría y Folio */}
      <div className="space-y-2">
        <div className="space-y-1">
          <label className="block text-[10px] font-bold uppercase tracking-wider text-gris-500 dark:text-dark-muted">
            Solicitó
          </label>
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
            className="w-full rounded-lg border border-gris-300 dark:border-dark-border bg-blanco dark:bg-dark-canvas px-3 py-2 text-base sm:text-sm font-medium text-gris-800 dark:text-dark-text focus:outline-none focus:border-guindo-900 dark:focus:border-dorado-400"
          />
        </div>

        <div className="grid grid-cols-2 gap-2.5">
          <div className="space-y-1">
            <label className="block text-[10px] font-bold uppercase tracking-wider text-gris-500 dark:text-dark-muted">
              Categoría
            </label>
            <select
              aria-label="Categoría"
              value={row.categoria}
              onChange={(e) =>
                onUpdateRow(row.idTemporal, {
                  categoria: e.target.value,
                })
              }
              className={`w-full rounded-lg border px-2.5 py-2 text-xs font-semibold focus:outline-none cursor-pointer ${getCategoryStyle(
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
          </div>

          <div className="space-y-1">
            <label className="block text-[10px] font-bold uppercase tracking-wider text-gris-500 dark:text-dark-muted">
              Folio / Oficio
            </label>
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
              placeholder="Opcional"
              className="w-full rounded-lg border border-gris-300 dark:border-dark-border bg-blanco dark:bg-dark-canvas px-2.5 py-2 text-sm text-gris-800 dark:text-dark-text placeholder:text-gris-500/65 focus:outline-none focus:border-dorado-500"
            />
          </div>
        </div>
      </div>

      {/* Métricas numéricas */}
      <div className="grid grid-cols-2 gap-2 rounded-xl bg-gris-100/75 dark:bg-dark-canvas/55 border border-gris-200 dark:border-dark-border p-2.5">
        <div className="space-y-1">
          <label className="block text-[10px] font-bold uppercase text-gris-500 dark:text-dark-muted">
            Barrido (ml)
          </label>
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
            className="w-full rounded-lg border border-gris-300 dark:border-dark-border bg-blanco dark:bg-dark-surface px-2.5 py-1.5 text-sm font-semibold text-right tabular-nums text-gris-900 dark:text-dark-text focus:outline-none focus:border-guindo-900 dark:focus:border-dorado-400"
          />
        </div>

        <div className="space-y-1">
          <label className="block text-[10px] font-bold uppercase text-gris-500 dark:text-dark-muted">
            Área (m²)
          </label>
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
            className="w-full rounded-lg border border-gris-300 dark:border-dark-border bg-blanco dark:bg-dark-surface px-2.5 py-1.5 text-sm font-semibold text-right tabular-nums text-gris-900 dark:text-dark-text focus:outline-none focus:border-guindo-900 dark:focus:border-dorado-400"
          />
        </div>

        <div className="space-y-1">
          <label className="block text-[10px] font-bold uppercase text-gris-500 dark:text-dark-muted">
            Volumen (m³)
          </label>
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
            className="w-full rounded-lg border border-gris-300 dark:border-dark-border bg-blanco dark:bg-dark-surface px-2.5 py-1.5 text-sm font-bold text-right tabular-nums text-gris-900 dark:text-dark-text focus:outline-none focus:border-guindo-900 dark:focus:border-dorado-400"
          />
        </div>

        <div className="space-y-1 flex flex-col justify-between rounded-lg bg-guindo-50 dark:bg-guindo-900/35 border border-guindo-900/20 dark:border-guindo-700/50 px-2.5 py-1.5">
          <span className="block text-[10px] font-bold uppercase text-guindo-900 dark:text-dorado-300">
            Peso (kg)
          </span>
          <span
            title={`Calculado automáticamente: ${previewM3} m³ × ${factorKgPorM3} kg/m³`}
            className="text-sm font-bold text-right tabular-nums text-guindo-900 dark:text-dorado-300"
          >
            {displayedKg.toLocaleString('es-MX', {
              minimumFractionDigits: 0,
              maximumFractionDigits: 2,
            })}{' '}
            kg
          </span>
        </div>
      </div>
    </article>
  )
}

export const ReportesPreviewMobileCard = memo(ReportesPreviewMobileCardComponent)
