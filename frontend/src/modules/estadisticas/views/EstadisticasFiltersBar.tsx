import {
  AlertCircle,
  CalendarDays,
  CalendarRange,
  Filter,
  Layers,
  Loader2,
  RotateCcw,
  SlidersHorizontal,
  Tag,
  X,
} from 'lucide-react'
import { useEstadisticasController } from '../hooks/useEstadisticasController'
import { useEstadisticasFilterForm } from '../hooks/useEstadisticasFilterForm'
import {
  ANIOS_DISPONIBLES,
  formatFechaCompleta,
  formatMesNombre,
  MESES_CATALOGO,
  type FiltroTemporalModo,
} from '../models/estadisticas.model'
import { EstadisticasDatePicker } from './EstadisticasDatePicker'

const TEMPORAL_TABS: readonly {
  id: FiltroTemporalModo
  label: string
  hint: string
}[] = [
  { id: 'mes', label: 'Por mes', hint: 'Elige un mes en un clic' },
  { id: 'rango', label: 'Por rango de fechas', hint: 'Usa el calendario interactivo' },
  { id: 'anio', label: 'Por año', hint: 'Consulta un año completo' },
] as const

export function EstadisticasFiltersBar() {
  const { state, activeFiltersCount, toggleCategoryFilter, resetFilters } =
    useEstadisticasController()
  const {
    draftValues,
    temporalMode,
    formState,
    formAction,
    isPending,
    fechaInicioRef,
    fechaFinRef,
    changeTemporalMode,
    updateField,
    selectMonthImmediate,
    selectYearImmediate,
    toggleCategoryImmediate,
    applyQuickPreset,
    clearTemporalFilter,
  } = useEstadisticasFilterForm()

  const isBusy = isPending || state.isLoadingDashboard

  const activePeriodChip = (() => {
    const f = state.filtros
    if (f.fechaInicio && f.fechaFin) {
      return `${formatFechaCompleta(f.fechaInicio)} – ${formatFechaCompleta(f.fechaFin)}`
    }
    if (f.fechaInicio) {
      return `Desde ${formatFechaCompleta(f.fechaInicio)}`
    }
    if (f.fechaFin) {
      return `Hasta ${formatFechaCompleta(f.fechaFin)}`
    }
    if (f.mes !== undefined && f.anio !== undefined) {
      return `${formatMesNombre(f.mes)} ${f.anio}`
    }
    if (f.mes !== undefined) {
      return `Mes: ${formatMesNombre(f.mes)}`
    }
    if (f.anio !== undefined) {
      return `Año ${f.anio}`
    }
    return null
  })()

  const selectedAnioNum = draftValues.anio ? Number(draftValues.anio) : undefined
  const selectedMesNum = draftValues.mes ? Number(draftValues.mes) : undefined

  const isPresetAll = activeFiltersCount === 0
  const isPresetOct =
    state.filtros.anio === 2026 &&
    state.filtros.mes === 10 &&
    !state.filtros.fechaInicio &&
    !state.filtros.fechaFin
  const isPresetLastWeek =
    state.filtros.fechaInicio === '2026-10-19' &&
    state.filtros.fechaFin === '2026-10-25'
  const isPresetQ3 =
    state.filtros.fechaInicio === '2026-07-01' &&
    state.filtros.fechaFin === '2026-09-30'
  const isPreset2026 =
    state.filtros.anio === 2026 &&
    state.filtros.mes === undefined &&
    !state.filtros.fechaInicio &&
    !state.filtros.fechaFin

  const hasRangeChanges =
    draftValues.fechaInicio !== (state.filtros.fechaInicio ?? '') ||
    draftValues.fechaFin !== (state.filtros.fechaFin ?? '')

  return (
    <section
      aria-label="Filtros de consulta estadística"
      className="bg-blanco dark:bg-dark-surface rounded-2xl border border-gris-300 dark:border-dark-border shadow-sm p-5 space-y-4 transition-colors duration-200"
    >
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3 pb-3.5 border-b border-gris-300/80 dark:border-dark-border">
        <div className="flex items-center gap-2.5">
          <div className="h-9 w-9 rounded-xl bg-guindo-100 dark:bg-guindo-900/50 text-guindo-900 dark:text-dorado-300 border border-guindo-900/15 dark:border-guindo-700/50 flex items-center justify-center shrink-0">
            <SlidersHorizontal className="h-4 w-4" />
          </div>
          <div>
            <h2 className="text-sm font-bold text-gris-900 dark:text-dark-text flex items-center gap-2 flex-wrap">
              <span>Buscar por periodo y categoría</span>
              {activeFiltersCount > 0 ? (
                <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-guindo-900 dark:bg-guindo-700 text-blanco tabular-nums">
                  {activeFiltersCount} filtro{activeFiltersCount > 1 ? 's' : ''} activo{activeFiltersCount > 1 ? 's' : ''}
                </span>
              ) : (
                <span className="px-2 py-0.5 rounded-full text-[10px] font-semibold bg-gris-100 dark:bg-dark-elevated text-gris-700 dark:text-dark-muted border border-gris-300 dark:border-dark-border">
                  Histórico completo
                </span>
              )}
            </h2>
            <p className="text-[11px] text-gris-500 dark:text-dark-muted">
              Elige cómo consultar las fechas: selecciona un mes directo, un rango en el calendario o un año completo.
            </p>
          </div>
        </div>

        <div
          role="tablist"
          aria-label="Modo de búsqueda temporal"
          className="inline-flex rounded-xl bg-gris-100 dark:bg-dark-elevated p-1 border border-gris-300 dark:border-dark-border self-start lg:self-auto"
        >
          {TEMPORAL_TABS.map((tab) => {
            const isActive = temporalMode === tab.id
            return (
              <button
                key={tab.id}
                type="button"
                role="tab"
                aria-selected={isActive}
                onClick={() => changeTemporalMode(tab.id)}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition-all cursor-pointer whitespace-nowrap ${
                  isActive
                    ? 'bg-guindo-900 dark:bg-guindo-700 text-blanco shadow-xs'
                    : 'text-gris-700 dark:text-dark-muted hover:text-guindo-900 dark:hover:text-dark-text'
                }`}
              >
                {tab.id === 'mes' && <CalendarDays className="h-3.5 w-3.5" />}
                {tab.id === 'rango' && <CalendarRange className="h-3.5 w-3.5" />}
                {tab.id === 'anio' && <Layers className="h-3.5 w-3.5" />}
                <span>{tab.label}</span>
              </button>
            )
          })}
        </div>
      </div>

      <div className="flex items-center gap-1.5 flex-wrap">
        <span className="text-[11px] font-semibold text-gris-500 dark:text-dark-muted mr-1">
          Accesos rápidos:
        </span>
        {(
          [
            { id: 'all', label: 'Todo el histórico', active: isPresetAll },
            { id: 'last_week_oct', label: 'Última semana (19–25 Oct)', active: isPresetLastWeek },
            { id: 'oct_2026', label: 'Octubre 2026', active: isPresetOct },
            { id: 'q3_2026', label: 'Jul–Sep 2026', active: isPresetQ3 },
            { id: '2026', label: 'Todo 2026', active: isPreset2026 },
          ] as const
        ).map((preset) => (
          <button
            key={preset.id}
            type="button"
            disabled={isBusy}
            onClick={() => void applyQuickPreset(preset.id)}
            className={`px-2.5 py-1 rounded-full text-[11px] font-semibold transition-colors cursor-pointer disabled:opacity-60 border ${
              preset.active
                ? 'bg-dorado-100 dark:bg-dorado-500/20 text-dorado-700 dark:text-dorado-300 border-dorado-600/70 dark:border-dorado-500/60'
                : 'bg-blanco dark:bg-dark-elevated text-gris-700 dark:text-dark-muted hover:text-guindo-900 dark:hover:text-dark-text border-gris-300 dark:border-dark-border hover:border-dorado-600/70'
            }`}
          >
            {preset.label}
          </button>
        ))}
      </div>

      {formState.error && (
        <div
          role="alert"
          className="flex items-center gap-2 rounded-xl border border-guindo-700/30 dark:border-guindo-600/60 bg-guindo-50 dark:bg-guindo-950/60 px-3.5 py-2.5 text-xs font-semibold text-guindo-900 dark:text-guindo-100"
        >
          <AlertCircle className="h-4 w-4 shrink-0 text-guindo-900 dark:text-dorado-300" />
          <span>{formState.error}</span>
        </div>
      )}

      <form action={formAction} className="space-y-4" noValidate>
        <input type="hidden" name="temporalMode" value={temporalMode} />
        {draftValues.mes && <input type="hidden" name="mes" value={draftValues.mes} />}
        {draftValues.anio && <input type="hidden" name="anio" value={draftValues.anio} />}
        {draftValues.categoriaIds.map((id) => (
          <input key={`cat-hidden-${id}`} type="hidden" name="categoriaIds" value={id} />
        ))}

        {temporalMode === 'mes' && (
          <div className="rounded-xl border border-gris-300 dark:border-dark-border bg-gris-100/70 dark:bg-dark-canvas/45 p-3.5 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-1.5 flex-wrap">
                <span className="text-xs font-semibold text-gris-700 dark:text-dark-muted mr-1">
                  Año:
                </span>
                <button
                  type="button"
                  disabled={isBusy}
                  onClick={() => void selectYearImmediate(undefined, true)}
                  className={`px-3 py-1 rounded-lg text-xs font-semibold transition-colors cursor-pointer ${
                    selectedAnioNum === undefined
                      ? 'bg-guindo-900 dark:bg-guindo-700 text-blanco shadow-xs'
                      : 'bg-blanco dark:bg-dark-surface text-gris-700 dark:text-dark-muted border border-gris-300 dark:border-dark-border hover:border-dorado-600'
                  }`}
                >
                  Todos
                </button>
                {ANIOS_DISPONIBLES.map((anio) => (
                  <button
                    key={anio}
                    type="button"
                    disabled={isBusy}
                    onClick={() => void selectYearImmediate(anio, true)}
                    className={`px-3 py-1 rounded-lg text-xs font-semibold tabular-nums transition-colors cursor-pointer ${
                      selectedAnioNum === anio
                        ? 'bg-guindo-900 dark:bg-guindo-700 text-blanco shadow-xs'
                        : 'bg-blanco dark:bg-dark-surface text-gris-700 dark:text-dark-muted border border-gris-300 dark:border-dark-border hover:border-dorado-600'
                    }`}
                  >
                    {anio}
                  </button>
                ))}
              </div>

              <button
                type="button"
                disabled={isBusy || selectedMesNum === undefined}
                onClick={() => void selectMonthImmediate(undefined, selectedAnioNum)}
                className="text-[11px] font-semibold text-guindo-900 dark:text-dorado-300 hover:underline disabled:opacity-45 cursor-pointer"
              >
                Ver todos los meses{selectedAnioNum ? ` de ${selectedAnioNum}` : ''}
              </button>
            </div>

            <div className="grid grid-cols-3 sm:grid-cols-4 md:grid-cols-6 lg:grid-cols-12 gap-1.5">
              {MESES_CATALOGO.map((m) => {
                const isSelected = selectedMesNum === m.value
                return (
                  <button
                    key={m.value}
                    type="button"
                    disabled={isBusy}
                    onClick={() =>
                      void selectMonthImmediate(
                        isSelected ? undefined : m.value,
                        selectedAnioNum,
                      )
                    }
                    title={m.label}
                    aria-pressed={isSelected}
                    className={`py-2 px-2 rounded-xl text-xs font-semibold transition-all cursor-pointer disabled:opacity-60 ${
                      isSelected
                        ? 'bg-guindo-900 dark:bg-guindo-700 text-blanco shadow-xs ring-2 ring-dorado-500/40'
                        : 'bg-blanco dark:bg-dark-surface text-gris-800 dark:text-dark-text border border-gris-300 dark:border-dark-border hover:border-dorado-600 hover:text-guindo-900 dark:hover:text-dorado-300'
                    }`}
                  >
                    {m.short}
                  </button>
                )
              })}
            </div>
          </div>
        )}

        {temporalMode === 'rango' && (
          <div className="rounded-xl border border-gris-300 dark:border-dark-border bg-gris-100/70 dark:bg-dark-canvas/45 p-3.5">
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-12 gap-3.5 items-end">
              <div className="lg:col-span-4">
                <EstadisticasDatePicker
                  id="estadisticas-fecha-inicio"
                  name="fechaInicio"
                  label="Fecha inicio"
                  value={draftValues.fechaInicio}
                  onChange={(val) => updateField('fechaInicio', val)}
                  placeholder="Elegir fecha inicial..."
                  disabled={isBusy}
                  hasError={formState.fieldError === 'fechaInicio'}
                  buttonRef={fechaInicioRef}
                  rangeStart={draftValues.fechaInicio}
                  rangeEnd={draftValues.fechaFin}
                  defaultViewDate={draftValues.fechaFin || '2026-10-01'}
                />
              </div>

              <div className="lg:col-span-4">
                <EstadisticasDatePicker
                  id="estadisticas-fecha-fin"
                  name="fechaFin"
                  label="Fecha fin"
                  value={draftValues.fechaFin}
                  onChange={(val) => updateField('fechaFin', val)}
                  placeholder="Elegir fecha final..."
                  disabled={isBusy}
                  hasError={formState.fieldError === 'fechaFin'}
                  buttonRef={fechaFinRef}
                  rangeStart={draftValues.fechaInicio}
                  rangeEnd={draftValues.fechaFin}
                  defaultViewDate={draftValues.fechaInicio || '2026-10-31'}
                  align="left"
                />
              </div>

              <div className="sm:col-span-2 lg:col-span-4 flex items-center gap-2">
                <button
                  type="submit"
                  name="intent"
                  value="apply"
                  disabled={isBusy}
                  className={`flex-1 inline-flex items-center justify-center gap-2 rounded-lg bg-guindo-900 hover:bg-guindo-800 dark:bg-guindo-700 dark:hover:bg-guindo-600 text-blanco px-4 py-2 text-xs font-semibold shadow-xs transition-colors disabled:opacity-60 cursor-pointer ${
                    hasRangeChanges ? 'ring-2 ring-dorado-500/50' : ''
                  }`}
                >
                  {isPending ? (
                    <>
                      <Loader2 className="h-3.5 w-3.5 animate-spin" />
                      <span>Consultando...</span>
                    </>
                  ) : (
                    <>
                      <Filter className="h-3.5 w-3.5" />
                      <span>Aplicar rango</span>
                    </>
                  )}
                </button>
              </div>
            </div>
          </div>
        )}

        {temporalMode === 'anio' && (
          <div className="rounded-xl border border-gris-300 dark:border-dark-border bg-gris-100/70 dark:bg-dark-canvas/45 p-3.5">
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
              <button
                type="button"
                disabled={isBusy}
                onClick={() => void selectYearImmediate(undefined, false)}
                className={`rounded-xl border p-3 text-left transition-all cursor-pointer ${
                  selectedAnioNum === undefined && !state.filtros.fechaInicio && !state.filtros.fechaFin
                    ? 'bg-guindo-900 dark:bg-guindo-700 text-blanco border-guindo-900 dark:border-guindo-600 shadow-xs'
                    : 'bg-blanco dark:bg-dark-surface text-gris-800 dark:text-dark-text border-gris-300 dark:border-dark-border hover:border-dorado-600'
                }`}
              >
                <span className="block text-sm font-bold">Todos los años</span>
                <span
                  className={`block text-[11px] mt-0.5 ${
                    selectedAnioNum === undefined && !state.filtros.fechaInicio && !state.filtros.fechaFin
                      ? 'text-guindo-100'
                      : 'text-gris-500 dark:text-dark-muted'
                  }`}
                >
                  Acumulado histórico completo (2025 – 2026)
                </span>
              </button>

              {ANIOS_DISPONIBLES.map((anio) => {
                const isSelected =
                  selectedAnioNum === anio && selectedMesNum === undefined
                return (
                  <button
                    key={anio}
                    type="button"
                    disabled={isBusy}
                    onClick={() => void selectYearImmediate(anio, false)}
                    className={`rounded-xl border p-3 text-left transition-all cursor-pointer ${
                      isSelected
                        ? 'bg-guindo-900 dark:bg-guindo-700 text-blanco border-guindo-900 dark:border-guindo-600 shadow-xs'
                        : 'bg-blanco dark:bg-dark-surface text-gris-800 dark:text-dark-text border-gris-300 dark:border-dark-border hover:border-dorado-600'
                    }`}
                  >
                    <span className="block text-sm font-bold tabular-nums">
                      Año {anio}
                    </span>
                    <span
                      className={`block text-[11px] mt-0.5 ${
                        isSelected
                          ? 'text-guindo-100'
                          : 'text-gris-500 dark:text-dark-muted'
                      }`}
                    >
                      {anio === 2026
                        ? 'Enero a Octubre 2026'
                        : 'Julio a Diciembre 2025'}
                    </span>
                  </button>
                )
              })}
            </div>
          </div>
        )}

        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3 pt-1">
          <div className="flex items-center gap-2 flex-wrap">
            <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-gris-700 dark:text-dark-muted mr-1">
              <Tag className="h-3.5 w-3.5 text-dorado-700 dark:text-dorado-300" />
              <span>Categorías:</span>
            </span>

            {state.categorias.map((categoria) => {
              const selected = draftValues.categoriaIds.includes(categoria.id)
              return (
                <button
                  key={categoria.id}
                  type="button"
                  disabled={isBusy}
                  onClick={() => void toggleCategoryImmediate(categoria.id)}
                  title={categoria.descripcion ?? categoria.nombre}
                  aria-pressed={selected}
                  className={`px-3 py-1.5 rounded-full text-xs font-semibold border transition-colors cursor-pointer disabled:opacity-60 ${
                    selected
                      ? 'bg-guindo-900 dark:bg-guindo-700 text-blanco border-guindo-900 dark:border-guindo-600 shadow-xs'
                      : 'bg-blanco dark:bg-dark-elevated text-gris-800 dark:text-dark-muted border-gris-300 dark:border-dark-border hover:border-dorado-600 hover:text-guindo-900 dark:hover:text-dark-text'
                  }`}
                >
                  {categoria.nombre}
                </button>
              )
            })}

            {draftValues.categoriaIds.length === 0 &&
              state.categorias.length > 0 && (
                <span className="text-[11px] text-gris-500 dark:text-dark-muted italic">
                  (Todas incluidas)
                </span>
              )}
          </div>

          {activeFiltersCount > 0 && (
            <button
              type="button"
              disabled={isBusy}
              onClick={() => void resetFilters()}
              className="inline-flex items-center gap-1.5 self-start lg:self-auto rounded-lg border border-gris-300 dark:border-dark-border bg-blanco dark:bg-dark-elevated px-3.5 py-1.5 text-xs font-semibold text-gris-700 dark:text-dark-muted hover:text-guindo-900 dark:hover:text-dorado-300 hover:border-dorado-500 transition-colors disabled:opacity-50 cursor-pointer"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              <span>Limpiar filtros</span>
            </button>
          )}
        </div>

        {(activePeriodChip || (state.filtros.categoriaIds?.length ?? 0) > 0) && (
          <div className="pt-2.5 border-t border-gris-200/70 dark:border-dark-border flex items-center gap-2 flex-wrap text-[11px]">
            <span className="font-semibold text-gris-500 dark:text-dark-muted">
              Viendo ahora:
            </span>

            {activePeriodChip && (
              <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-guindo-50 dark:bg-guindo-950/60 border border-guindo-700/25 dark:border-guindo-600/50 text-guindo-900 dark:text-dorado-300 font-semibold">
                <span>{activePeriodChip}</span>
                <button
                  type="button"
                  onClick={() => void clearTemporalFilter()}
                  aria-label="Quitar filtro de periodo"
                  className="hover:opacity-75 cursor-pointer"
                >
                  <X className="h-3 w-3" />
                </button>
              </span>
            )}

            {state.filtros.categoriaIds?.map((catId) => {
              const cat = state.categorias.find((c) => c.id === catId)
              if (!cat) return null
              return (
                <span
                  key={`active-cat-${catId}`}
                  className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-dorado-100/80 dark:bg-dorado-500/15 border border-dorado-500/40 text-dorado-700 dark:text-dorado-300 font-semibold"
                >
                  <span>{cat.nombre}</span>
                  <button
                    type="button"
                    onClick={() => void toggleCategoryFilter(catId)}
                    aria-label={`Quitar filtro ${cat.nombre}`}
                    className="hover:opacity-75 cursor-pointer"
                  >
                    <X className="h-3 w-3" />
                  </button>
                </span>
              )
            })}
          </div>
        )}
      </form>
    </section>
  )
}
