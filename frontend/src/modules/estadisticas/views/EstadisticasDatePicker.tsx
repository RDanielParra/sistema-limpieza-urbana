import {
  Calendar,
  ChevronLeft,
  ChevronRight,
  X,
} from 'lucide-react'
import {
  useEffect,
  useMemo,
  useRef,
  useState,
  type RefObject,
} from 'react'
import {
  formatFechaCompleta,
  formatWeekRangeLabel,
  getWeekBoundsFromIso,
  MESES_CATALOGO,
  parseIsoDate,
  toIsoDate,
  type DisponibilidadTemporal,
} from '../models/estadisticas.model'

type CalendarViewMode = 'days' | 'months' | 'years'

const DIAS_SEMANA = ['Lu', 'Ma', 'Mi', 'Ju', 'Vi', 'Sá', 'Do'] as const

interface CalendarCell {
  iso: string
  day: number
  inCurrentMonth: boolean
}

function buildMonthGrid(year: number, monthIndex: number): CalendarCell[] {
  const firstOfMonth = new Date(year, monthIndex, 1)
  const jsDay = firstOfMonth.getDay() // 0=Dom .. 6=Sab
  const mondayOffset = jsDay === 0 ? 6 : jsDay - 1
  const gridStart = new Date(year, monthIndex, 1 - mondayOffset)

  const cells: CalendarCell[] = []
  for (let i = 0; i < 42; i += 1) {
    const d = new Date(
      gridStart.getFullYear(),
      gridStart.getMonth(),
      gridStart.getDate() + i,
    )
    cells.push({
      iso: toIsoDate(d),
      day: d.getDate(),
      inCurrentMonth: d.getMonth() === monthIndex,
    })
  }
  return cells
}

export interface EstadisticasDatePickerProps {
  id: string
  name?: string
  label: string
  value: string
  onChange: (nextIso: string) => void
  placeholder?: string
  disabled?: boolean
  hasError?: boolean
  buttonRef?: RefObject<HTMLButtonElement | null>
  rangeStart?: string
  rangeEnd?: string
  selectionMode?: 'day' | 'week'
  defaultViewDate?: string
  disponibilidad?: DisponibilidadTemporal
  align?: 'left' | 'right'
}

export function EstadisticasDatePicker({
  id,
  name,
  label,
  value,
  onChange,
  placeholder = 'Seleccionar fecha',
  disabled = false,
  hasError = false,
  buttonRef,
  rangeStart,
  rangeEnd,
  selectionMode = 'day',
  defaultViewDate,
  disponibilidad,
  align = 'left',
}: EstadisticasDatePickerProps) {
  const containerRef = useRef<HTMLDivElement>(null)
  const [isOpen, setIsOpen] = useState(false)
  const [viewMode, setViewMode] = useState<CalendarViewMode>('days')
  const [hoveredIso, setHoveredIso] = useState<string | null>(null)

  const restrictToAvailable = Boolean(disponibilidad?.isLoaded)
  const hasAnyData = !restrictToAvailable || (disponibilidad?.fechas.length ?? 0) > 0

  const fallbackAnchorIso = defaultViewDate || disponibilidad?.maxFecha || ''

  const initialDate = useMemo(
    () =>
      parseIsoDate(value) ??
      parseIsoDate(fallbackAnchorIso) ??
      new Date(),
    [value, fallbackAnchorIso],
  )

  const [viewYear, setViewYear] = useState<number>(initialDate.getFullYear())
  const [viewMonth, setViewMonth] = useState<number>(initialDate.getMonth())

  const todayIso = useMemo(() => toIsoDate(new Date()), [])

  // Meses disponibles ordenados ascendentemente para navegación inteligente con flechas
  const availableMonthsAsc = useMemo(() => {
    if (!restrictToAvailable || !disponibilidad) return []
    return [...disponibilidad.meses].sort((a, b) =>
      a.periodo.localeCompare(b.periodo),
    )
  }, [restrictToAvailable, disponibilidad])

  const availableYearsAsc = useMemo(() => {
    if (!restrictToAvailable || !disponibilidad) return []
    return [...disponibilidad.anios].sort((a, b) => a - b)
  }, [restrictToAvailable, disponibilidad])

  const availableMonthsInViewYear = useMemo(() => {
    if (!restrictToAvailable || !disponibilidad) {
      return MESES_CATALOGO.map((m) => m.value)
    }
    return disponibilidad.mesesByAnio.get(viewYear) ?? []
  }, [restrictToAvailable, disponibilidad, viewYear])

  const openPopover = () => {
    if (disabled) return
    const anchor =
      parseIsoDate(value) ??
      parseIsoDate(fallbackAnchorIso) ??
      new Date()
    setViewYear(anchor.getFullYear())
    setViewMonth(anchor.getMonth())
    setViewMode('days')
    setIsOpen((prev) => !prev)
  }

  useEffect(() => {
    if (!isOpen) return

    const handlePointerDown = (event: MouseEvent) => {
      if (
        containerRef.current &&
        !containerRef.current.contains(event.target as Node)
      ) {
        setIsOpen(false)
      }
    }

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setIsOpen(false)
      }
    }

    document.addEventListener('mousedown', handlePointerDown)
    document.addEventListener('keydown', handleKeyDown)
    return () => {
      document.removeEventListener('mousedown', handlePointerDown)
      document.removeEventListener('keydown', handleKeyDown)
    }
  }, [isOpen])

  const cells = useMemo(
    () => buildMonthGrid(viewYear, viewMonth),
    [viewYear, viewMonth],
  )

  const selectedWeekBounds = useMemo(
    () => (selectionMode === 'week' && value ? getWeekBoundsFromIso(value) : null),
    [selectionMode, value],
  )

  const hoveredWeekBounds = useMemo(
    () =>
      selectionMode === 'week' && hoveredIso
        ? getWeekBoundsFromIso(hoveredIso)
        : null,
    [selectionMode, hoveredIso],
  )

  const yearBlockStart = Math.floor(viewYear / 12) * 12
  const yearsGrid = useMemo(() => {
    if (restrictToAvailable) {
      return availableYearsAsc
    }
    return Array.from({ length: 12 }, (_, idx) => yearBlockStart + idx)
  }, [restrictToAvailable, availableYearsAsc, yearBlockStart])

  const currentPeriodKey = `${viewYear}-${String(viewMonth + 1).padStart(2, '0')}`
  const prevAvailableMonth = useMemo(() => {
    if (!restrictToAvailable) return null
    let prev: (typeof availableMonthsAsc)[number] | null = null
    for (const item of availableMonthsAsc) {
      if (item.periodo < currentPeriodKey) prev = item
    }
    return prev
  }, [restrictToAvailable, availableMonthsAsc, currentPeriodKey])

  const nextAvailableMonth = useMemo(() => {
    if (!restrictToAvailable) return null
    return availableMonthsAsc.find((item) => item.periodo > currentPeriodKey) ?? null
  }, [restrictToAvailable, availableMonthsAsc, currentPeriodKey])

  const prevAvailableYear = useMemo(() => {
    if (!restrictToAvailable) return null
    let prev: number | null = null
    for (const y of availableYearsAsc) {
      if (y < viewYear) prev = y
    }
    return prev
  }, [restrictToAvailable, availableYearsAsc, viewYear])

  const nextAvailableYear = useMemo(() => {
    if (!restrictToAvailable) return null
    return availableYearsAsc.find((y) => y > viewYear) ?? null
  }, [restrictToAvailable, availableYearsAsc, viewYear])

  const canGoPrev =
    !restrictToAvailable ||
    (viewMode === 'days'
      ? prevAvailableMonth !== null
      : viewMode === 'months'
        ? prevAvailableYear !== null
        : false)

  const canGoNext =
    !restrictToAvailable ||
    (viewMode === 'days'
      ? nextAvailableMonth !== null
      : viewMode === 'months'
        ? nextAvailableYear !== null
        : false)

  const handlePrev = () => {
    if (!canGoPrev) return
    if (viewMode === 'days') {
      if (restrictToAvailable && prevAvailableMonth) {
        setViewYear(prevAvailableMonth.anio)
        setViewMonth(prevAvailableMonth.mes - 1)
        return
      }
      if (viewMonth === 0) {
        setViewMonth(11)
        setViewYear((y) => y - 1)
      } else {
        setViewMonth((m) => m - 1)
      }
    } else if (viewMode === 'months') {
      if (restrictToAvailable && prevAvailableYear !== null) {
        setViewYear(prevAvailableYear)
        return
      }
      setViewYear((y) => y - 1)
    } else if (!restrictToAvailable) {
      setViewYear((y) => y - 12)
    }
  }

  const handleNext = () => {
    if (!canGoNext) return
    if (viewMode === 'days') {
      if (restrictToAvailable && nextAvailableMonth) {
        setViewYear(nextAvailableMonth.anio)
        setViewMonth(nextAvailableMonth.mes - 1)
        return
      }
      if (viewMonth === 11) {
        setViewMonth(0)
        setViewYear((y) => y + 1)
      } else {
        setViewMonth((m) => m + 1)
      }
    } else if (viewMode === 'months') {
      if (restrictToAvailable && nextAvailableYear !== null) {
        setViewYear(nextAvailableYear)
        return
      }
      setViewYear((y) => y + 1)
    } else if (!restrictToAvailable) {
      setViewYear((y) => y + 12)
    }
  }

  const isCellSelectable = (iso: string): boolean => {
    if (!restrictToAvailable || !disponibilidad) return true
    if (selectionMode === 'week') {
      const bounds = getWeekBoundsFromIso(iso)
      return disponibilidad.semanasKeysSet.has(bounds.semanaKey)
    }
    return disponibilidad.fechasSet.has(iso)
  }

  const handleSelectDay = (iso: string) => {
    if (!isCellSelectable(iso)) return
    if (selectionMode === 'week') {
      const bounds = getWeekBoundsFromIso(iso)
      onChange(bounds.fechaInicio)
    } else {
      onChange(iso)
    }
    setIsOpen(false)
  }

  const displayLabel = useMemo(() => {
    if (!value) return ''
    if (selectionMode === 'week' && selectedWeekBounds) {
      return `Sem ${selectedWeekBounds.semanaIso} · ${formatWeekRangeLabel(selectedWeekBounds.fechaInicio, selectedWeekBounds.fechaFin)}`
    }
    return formatFechaCompleta(value)
  }, [value, selectionMode, selectedWeekBounds])

  const mesActualLabel = MESES_CATALOGO[viewMonth]?.label ?? ''

  const effectiveRangeStart =
    rangeStart && rangeEnd
      ? rangeStart <= rangeEnd
        ? rangeStart
        : rangeEnd
      : rangeStart
  const effectiveRangeEnd =
    rangeStart && rangeEnd
      ? rangeStart <= rangeEnd
        ? rangeEnd
        : rangeStart
      : rangeEnd

  return (
    <div ref={containerRef} className="relative space-y-1.5">
      <label
        htmlFor={id}
        className="flex items-center gap-1.5 text-xs font-semibold text-gris-800 dark:text-dark-text/90"
      >
        <Calendar className="h-3.5 w-3.5 text-dorado-700 dark:text-dorado-300" />
        <span>{label}</span>
      </label>

      {name && <input type="hidden" name={name} value={value} />}

      <div className="relative">
        <button
          ref={buttonRef}
          id={id}
          type="button"
          disabled={disabled}
          onClick={openPopover}
          aria-expanded={isOpen}
          aria-haspopup="dialog"
          aria-invalid={hasError}
          className={`w-full flex items-center justify-between gap-2 rounded-lg border bg-blanco dark:bg-dark-canvas px-3 py-2.5 sm:py-2 text-left text-sm sm:text-xs transition-colors cursor-pointer disabled:opacity-60 focus:outline-none focus:ring-2 focus:ring-dorado-500/35 focus:border-guindo-900 dark:focus:border-dorado-400 ${
            hasError
              ? 'border-guindo-800 dark:border-guindo-600'
              : isOpen
                ? 'border-guindo-900 dark:border-dorado-400 ring-2 ring-dorado-500/25'
                : 'border-gris-500/45 dark:border-dark-border hover:border-dorado-600'
          }`}
        >
          <span
            className={`truncate ${
              displayLabel
                ? 'font-semibold text-gris-900 dark:text-dark-text'
                : 'text-gris-500 dark:text-dark-muted'
            }`}
          >
            {displayLabel || placeholder}
          </span>

          <span className="flex items-center gap-1 shrink-0">
            {value && !disabled && selectionMode === 'day' && (
              <span
                role="button"
                tabIndex={0}
                aria-label={`Limpiar ${label.toLowerCase()}`}
                onClick={(e) => {
                  e.stopPropagation()
                  onChange('')
                }}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault()
                    e.stopPropagation()
                    onChange('')
                  }
                }}
                className="p-1 sm:p-0.5 rounded text-gris-500 hover:text-guindo-900 dark:text-dark-muted dark:hover:text-dorado-300 hover:bg-gris-100 dark:hover:bg-dark-elevated"
              >
                <X className="h-3.5 w-3.5" />
              </span>
            )}
            <Calendar className="h-3.5 w-3.5 text-gris-500 dark:text-dark-muted" />
          </span>
        </button>

        {isOpen && (
          <div
            onClick={(e) => {
              if (e.target === e.currentTarget) setIsOpen(false)
            }}
            className="fixed inset-0 z-50 flex items-end justify-center bg-gris-950/55 dark:bg-black/70 backdrop-blur-[2px] p-2.5 sm:static sm:inset-auto sm:z-auto sm:block sm:bg-transparent sm:dark:bg-transparent sm:backdrop-blur-none sm:p-0"
          >
            <div
              role="dialog"
              aria-label={`Calendario para ${label}`}
              className={`w-full max-w-[360px] sm:w-[296px] sm:max-w-none sm:absolute sm:z-50 sm:mt-1.5 rounded-2xl border border-gris-300 dark:border-dark-border bg-blanco dark:bg-dark-surface shadow-2xl ring-1 ring-gris-900/10 dark:ring-white/5 p-4 pb-safe sm:p-3.5 space-y-3 animate-slu-sheet-up sm:animate-slu-panel-in ${
                align === 'right' ? 'sm:right-0' : 'sm:left-0'
              }`}
            >
              <div className="flex sm:hidden items-center justify-between pb-2 border-b border-gris-200 dark:border-dark-border">
                <span className="inline-flex items-center gap-1.5 text-xs font-bold text-gris-900 dark:text-dark-text">
                  <Calendar className="h-3.5 w-3.5 text-dorado-700 dark:text-dorado-300" />
                  <span>{label}</span>
                </span>
                <button
                  type="button"
                  onClick={() => setIsOpen(false)}
                  aria-label="Cerrar calendario"
                  className="h-8 w-8 rounded-lg flex items-center justify-center text-gris-500 dark:text-dark-muted hover:bg-gris-100 dark:hover:bg-dark-elevated cursor-pointer"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>

              {!hasAnyData ? (
                <div className="py-6 text-center text-xs text-gris-500 dark:text-dark-muted">
                  No hay fechas con información registrada todavía.
                </div>
              ) : (
                <>
                  <div className="flex items-center justify-between gap-1">
                    <button
                      type="button"
                      disabled={!canGoPrev}
                      onClick={handlePrev}
                      aria-label="Anterior"
                      className="h-9 w-9 sm:h-8 sm:w-8 rounded-lg border border-gris-300 dark:border-dark-border bg-gris-100/80 dark:bg-dark-elevated flex items-center justify-center text-gris-700 dark:text-dark-text hover:border-dorado-600 hover:text-guindo-900 dark:hover:text-dorado-300 transition-colors cursor-pointer disabled:opacity-35 disabled:cursor-not-allowed"
                    >
                      <ChevronLeft className="h-4 w-4" />
                    </button>

                    <div className="flex items-center gap-1">
                      {viewMode === 'days' && (
                        <>
                          <button
                            type="button"
                            onClick={() => setViewMode('months')}
                            title="Elegir mes con datos"
                            className="px-2.5 py-1.5 sm:py-1 rounded-lg text-xs font-bold text-gris-900 dark:text-dark-text hover:bg-guindo-50 dark:hover:bg-dark-elevated hover:text-guindo-900 dark:hover:text-dorado-300 transition-colors cursor-pointer"
                          >
                            {mesActualLabel}
                          </button>
                          <button
                            type="button"
                            onClick={() => setViewMode('years')}
                            title="Elegir año con datos"
                            className="px-2 py-1.5 sm:py-1 rounded-lg text-xs font-bold text-dorado-700 dark:text-dorado-300 hover:bg-dorado-100/70 dark:hover:bg-dark-elevated transition-colors cursor-pointer tabular-nums"
                          >
                            {viewYear}
                          </button>
                        </>
                      )}

                      {viewMode === 'months' && (
                        <button
                          type="button"
                          onClick={() => setViewMode('years')}
                          className="px-3 py-1.5 sm:py-1 rounded-lg text-xs font-bold text-gris-900 dark:text-dark-text hover:bg-guindo-50 dark:hover:bg-dark-elevated hover:text-guindo-900 dark:hover:text-dorado-300 transition-colors cursor-pointer tabular-nums"
                        >
                          Año {viewYear}
                        </button>
                      )}

                      {viewMode === 'years' && (
                        <span className="px-2.5 py-1 text-xs font-bold text-gris-900 dark:text-dark-text tabular-nums">
                          {restrictToAvailable
                            ? 'Años con registros'
                            : `${yearBlockStart} – ${yearBlockStart + 11}`}
                        </span>
                      )}
                    </div>

                    <button
                      type="button"
                      disabled={!canGoNext}
                      onClick={handleNext}
                      aria-label="Siguiente"
                      className="h-9 w-9 sm:h-8 sm:w-8 rounded-lg border border-gris-300 dark:border-dark-border bg-gris-100/80 dark:bg-dark-elevated flex items-center justify-center text-gris-700 dark:text-dark-text hover:border-dorado-600 hover:text-guindo-900 dark:hover:text-dorado-300 transition-colors cursor-pointer disabled:opacity-35 disabled:cursor-not-allowed"
                    >
                      <ChevronRight className="h-4 w-4" />
                    </button>
                  </div>

                  {viewMode === 'days' && (
                    <div className="space-y-1.5">
                      {selectionMode === 'week' ? (
                        <p className="text-[11px] sm:text-[10px] text-center font-medium text-dorado-700 dark:text-dorado-300">
                          Solo están habilitadas las semanas con información (Lun–Dom)
                        </p>
                      ) : restrictToAvailable ? (
                        <p className="text-[11px] sm:text-[10px] text-center font-medium text-gris-500 dark:text-dark-muted">
                          Solo están habilitados los días con registros cargados
                        </p>
                      ) : null}

                      <div className="grid grid-cols-7 gap-0.5 text-center">
                        {DIAS_SEMANA.map((dia) => (
                          <span
                            key={dia}
                            className="py-1 text-[10px] font-bold uppercase tracking-wider text-gris-500 dark:text-dark-muted"
                          >
                            {dia}
                          </span>
                        ))}
                      </div>

                      <div
                        className="grid grid-cols-7 gap-y-0.5"
                        onMouseLeave={() => setHoveredIso(null)}
                      >
                        {cells.map((cell) => {
                          const selectable = isCellSelectable(cell.iso)
                          const hasExactDayData =
                            !restrictToAvailable ||
                            Boolean(disponibilidad?.fechasSet.has(cell.iso))
                          const isSelectedDay =
                            selectionMode === 'day' && value === cell.iso
                          const isInSelectedWeek =
                            selectedWeekBounds !== null &&
                            cell.iso >= selectedWeekBounds.fechaInicio &&
                            cell.iso <= selectedWeekBounds.fechaFin
                          const isInHoveredWeek =
                            selectable &&
                            hoveredWeekBounds !== null &&
                            cell.iso >= hoveredWeekBounds.fechaInicio &&
                            cell.iso <= hoveredWeekBounds.fechaFin
                          const isRangeEdge =
                            selectionMode === 'day' &&
                            (cell.iso === effectiveRangeStart ||
                              cell.iso === effectiveRangeEnd)
                          const isInRange =
                            selectionMode === 'day' &&
                            Boolean(effectiveRangeStart && effectiveRangeEnd) &&
                            cell.iso > (effectiveRangeStart ?? '') &&
                            cell.iso < (effectiveRangeEnd ?? '')
                          const isToday = cell.iso === todayIso

                          let cellClasses =
                            'text-gris-900 dark:text-dark-text font-semibold hover:bg-guindo-50 dark:hover:bg-dark-elevated hover:text-guindo-900 dark:hover:text-dorado-300 cursor-pointer'

                          if (!selectable) {
                            cellClasses =
                              'text-gris-300 dark:text-dark-muted/25 cursor-not-allowed'
                          } else if (!cell.inCurrentMonth) {
                            cellClasses =
                              'text-gris-500 dark:text-dark-muted/65 hover:bg-gris-100/70 dark:hover:bg-dark-elevated/60 cursor-pointer'
                          }

                          if (isInRange || isInHoveredWeek) {
                            cellClasses = selectable
                              ? 'bg-dorado-100/80 dark:bg-dorado-500/20 text-guindo-900 dark:text-dorado-300 font-semibold rounded-none cursor-pointer'
                              : 'bg-dorado-100/35 dark:bg-dorado-500/10 text-gris-500/60 dark:text-dark-muted/40 rounded-none cursor-not-allowed'
                          }

                          if (isSelectedDay || isRangeEdge || isInSelectedWeek) {
                            cellClasses =
                              'bg-guindo-900 dark:bg-guindo-700 text-blanco font-bold shadow-xs cursor-pointer'
                          }

                          return (
                            <button
                              key={cell.iso}
                              type="button"
                              disabled={!selectable}
                              onMouseEnter={() => {
                                if (selectionMode === 'week' && selectable) {
                                  setHoveredIso(cell.iso)
                                }
                              }}
                              onClick={() => handleSelectDay(cell.iso)}
                              className={`relative h-10 sm:h-8 w-full rounded-lg text-xs tabular-nums transition-colors flex items-center justify-center ${cellClasses} ${
                                isToday && !isSelectedDay && !isInSelectedWeek && selectable
                                  ? 'ring-1 ring-dorado-500/80 font-bold'
                                  : ''
                              }`}
                            >
                              <span>{cell.day}</span>
                              {restrictToAvailable &&
                                hasExactDayData &&
                                cell.inCurrentMonth &&
                                !isSelectedDay &&
                                !isRangeEdge &&
                                !isInSelectedWeek && (
                                  <span
                                    aria-hidden="true"
                                    className="absolute bottom-1.5 sm:bottom-1 h-1 w-1 rounded-full bg-dorado-500 dark:bg-dorado-400"
                                  />
                                )}
                            </button>
                          )
                        })}
                      </div>
                    </div>
                  )}

                  {viewMode === 'months' && (
                    <div className="grid grid-cols-3 gap-1.5">
                      {MESES_CATALOGO.filter((mes) =>
                        availableMonthsInViewYear.includes(mes.value),
                      ).map((mes) => {
                        const idx = mes.value - 1
                        const isCurrent = idx === viewMonth
                        return (
                          <button
                            key={mes.value}
                            type="button"
                            onClick={() => {
                              setViewMonth(idx)
                              setViewMode('days')
                            }}
                            className={`py-2.5 sm:py-2 px-2 rounded-xl text-xs font-semibold transition-colors cursor-pointer ${
                              isCurrent
                                ? 'bg-guindo-900 dark:bg-guindo-700 text-blanco shadow-xs'
                                : 'bg-gris-100/70 dark:bg-dark-elevated text-gris-800 dark:text-dark-text hover:bg-guindo-50 dark:hover:bg-guindo-900/40 hover:text-guindo-900 dark:hover:text-dorado-300'
                            }`}
                          >
                            {mes.label}
                          </button>
                        )
                      })}
                    </div>
                  )}

                  {viewMode === 'years' && (
                    <div className="grid grid-cols-3 gap-1.5">
                      {yearsGrid.map((year) => {
                        const isCurrent = year === viewYear
                        return (
                          <button
                            key={year}
                            type="button"
                            onClick={() => {
                              setViewYear(year)
                              const monthsOfYear =
                                disponibilidad?.mesesByAnio.get(year) ?? []
                              if (
                                restrictToAvailable &&
                                monthsOfYear.length > 0 &&
                                !monthsOfYear.includes(viewMonth + 1)
                              ) {
                                setViewMonth(monthsOfYear[monthsOfYear.length - 1] - 1)
                              }
                              setViewMode('months')
                            }}
                            className={`py-2.5 sm:py-2 px-2 rounded-xl text-xs font-semibold tabular-nums transition-colors cursor-pointer ${
                              isCurrent
                                ? 'bg-guindo-900 dark:bg-guindo-700 text-blanco shadow-xs'
                                : 'bg-gris-100/70 dark:bg-dark-elevated text-gris-800 dark:text-dark-text hover:bg-guindo-50 dark:hover:bg-guindo-900/40 hover:text-guindo-900 dark:hover:text-dorado-300'
                            }`}
                          >
                            {year}
                          </button>
                        )
                      })}
                    </div>
                  )}
                </>
              )}

              <div className="pt-2 border-t border-gris-200 dark:border-dark-border flex items-center justify-between gap-2 text-xs sm:text-[11px]">
                {restrictToAvailable && disponibilidad?.maxFecha ? (
                  <button
                    type="button"
                    onClick={() => {
                      const latest = parseIsoDate(disponibilidad.maxFecha!)
                      if (!latest) return
                      setViewYear(latest.getFullYear())
                      setViewMonth(latest.getMonth())
                      setViewMode('days')
                    }}
                    className="py-1 sm:py-0 font-semibold text-guindo-900 dark:text-dorado-300 hover:underline cursor-pointer"
                  >
                    Último día con datos
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={() => {
                      const now = new Date()
                      setViewYear(now.getFullYear())
                      setViewMonth(now.getMonth())
                      setViewMode('days')
                    }}
                    className="py-1 sm:py-0 font-semibold text-guindo-900 dark:text-dorado-300 hover:underline cursor-pointer"
                  >
                    Ir a hoy
                  </button>
                )}

                <div className="flex items-center gap-3">
                  {value && selectionMode === 'day' && (
                    <button
                      type="button"
                      onClick={() => {
                        onChange('')
                        setIsOpen(false)
                      }}
                      className="py-1 sm:py-0 font-semibold text-gris-500 dark:text-dark-muted hover:text-gris-900 dark:hover:text-dark-text cursor-pointer"
                    >
                      Limpiar
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => setIsOpen(false)}
                    className="py-1 sm:py-0 font-semibold text-gris-500 dark:text-dark-muted hover:text-gris-900 dark:hover:text-dark-text cursor-pointer"
                  >
                    Cerrar
                  </button>
                </div>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  )
}
