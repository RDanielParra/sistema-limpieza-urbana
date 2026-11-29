import { useActionState, useCallback, useMemo, useRef, useState } from 'react'
import {
  formatMesNombre,
  formatWeekRangeLabel,
  inferFiltroTemporalModo,
  type EstadisticasFilterFormState,
  type EstadisticasFilterFormValues,
  type EstadisticasFiltroQuery,
  type FiltroTemporalModo,
} from '../models/estadisticas.model'
import { useEstadisticasController } from './useEstadisticasController'

const EMPTY_FORM_VALUES: EstadisticasFilterFormValues = {
  fechaInicio: '',
  fechaFin: '',
  mes: '',
  anio: '',
  categoriaIds: [],
}

function filtrosToFormValues(
  filtros: EstadisticasFiltroQuery,
): EstadisticasFilterFormValues {
  return {
    fechaInicio: filtros.fechaInicio ?? '',
    fechaFin: filtros.fechaFin ?? '',
    mes: filtros.mes !== undefined ? String(filtros.mes) : '',
    anio: filtros.anio !== undefined ? String(filtros.anio) : '',
    categoriaIds: filtros.categoriaIds ? [...filtros.categoriaIds] : [],
  }
}

export interface DynamicQuickPreset {
  id: string
  label: string
  mode: FiltroTemporalModo
  query: EstadisticasFiltroQuery
  isActive: boolean
}

export function useEstadisticasFilterForm() {
  const {
    state,
    disponibilidad,
    activeFiltersCount,
    applyFilters,
    resetFilters,
    toggleCategoryFilter,
  } = useEstadisticasController()

  const fechaInicioRef = useRef<HTMLButtonElement>(null)
  const fechaFinRef = useRef<HTMLButtonElement>(null)

  const [syncedFiltros, setSyncedFiltros] = useState<EstadisticasFiltroQuery>(
    state.filtros,
  )
  const [draftValues, setDraftValues] = useState<EstadisticasFilterFormValues>(
    () => filtrosToFormValues(state.filtros),
  )
  const [temporalMode, setTemporalMode] = useState<FiltroTemporalModo>(() =>
    inferFiltroTemporalModo(state.filtros),
  )

  if (syncedFiltros !== state.filtros) {
    setSyncedFiltros(state.filtros)
    setDraftValues(filtrosToFormValues(state.filtros))
  }

  const initialFormState: EstadisticasFilterFormState = {
    status: 'idle',
    error: null,
    fieldError: null,
    values: EMPTY_FORM_VALUES,
  }

  const submitFilterAction = async (
    _prevState: EstadisticasFilterFormState,
    formData: FormData,
  ): Promise<EstadisticasFilterFormState> => {
    const intent = String(formData.get('intent') ?? 'apply')

    if (intent === 'reset') {
      setDraftValues(EMPTY_FORM_VALUES)
      await resetFilters()
      return {
        status: 'applied',
        error: null,
        fieldError: null,
        values: EMPTY_FORM_VALUES,
      }
    }

    const mode = String(
      formData.get('temporalMode') ?? temporalMode,
    ) as FiltroTemporalModo
    const fechaInicio =
      mode === 'rango' ? String(formData.get('fechaInicio') ?? '').trim() : ''
    const fechaFin =
      mode === 'rango' ? String(formData.get('fechaFin') ?? '').trim() : ''
    const mesRaw =
      mode === 'mes' ? String(formData.get('mes') ?? '').trim() : ''
    const anioRaw =
      mode === 'mes' || mode === 'anio'
        ? String(formData.get('anio') ?? '').trim()
        : ''
    const categoriaIds = formData
      .getAll('categoriaIds')
      .map((val) => Number(val))
      .filter((id) => Number.isInteger(id) && id > 0)

    const preserved: EstadisticasFilterFormValues = {
      fechaInicio,
      fechaFin,
      mes: mesRaw,
      anio: anioRaw,
      categoriaIds,
    }

    if (fechaInicio && fechaFin && fechaInicio > fechaFin) {
      fechaFinRef.current?.focus()
      return {
        status: 'error',
        error: 'La fecha inicial no puede ser mayor que la fecha final.',
        fieldError: 'fechaFin',
        values: preserved,
      }
    }

    const mesParsed = mesRaw ? Number(mesRaw) : undefined
    if (
      mesParsed !== undefined &&
      (!Number.isInteger(mesParsed) || mesParsed < 1 || mesParsed > 12)
    ) {
      return {
        status: 'error',
        error: 'Selecciona un mes válido entre Enero y Diciembre.',
        fieldError: 'mes',
        values: preserved,
      }
    }

    const anioParsed = anioRaw ? Number(anioRaw) : undefined

    const query: EstadisticasFiltroQuery = {
      fechaInicio: fechaInicio || undefined,
      fechaFin: fechaFin || undefined,
      mes: mesParsed,
      anio: anioParsed,
      categoriaIds: categoriaIds.length > 0 ? categoriaIds : undefined,
    }

    await applyFilters(query)

    return {
      status: 'applied',
      error: null,
      fieldError: null,
      values: preserved,
    }
  }

  const [formState, formAction, isPending] = useActionState(
    submitFilterAction,
    initialFormState,
  )

  const changeTemporalMode = useCallback((nextMode: FiltroTemporalModo) => {
    setTemporalMode(nextMode)
    setDraftValues((prev) => {
      if (nextMode === 'rango') {
        return { ...prev, mes: '', anio: '' }
      }
      if (nextMode === 'anio') {
        return { ...prev, fechaInicio: '', fechaFin: '', mes: '' }
      }
      return { ...prev, fechaInicio: '', fechaFin: '' }
    })
  }, [])

  const updateField = useCallback(
    <K extends keyof EstadisticasFilterFormValues>(
      field: K,
      value: EstadisticasFilterFormValues[K],
    ) => {
      setDraftValues((prev) => ({
        ...prev,
        [field]: value,
      }))
    },
    [],
  )

  const selectMonthImmediate = useCallback(
    async (mesValue: number | undefined, anioValue?: number | undefined) => {
      let resolvedAnio =
        anioValue !== undefined
          ? anioValue
          : draftValues.anio
            ? Number(draftValues.anio)
            : undefined

      if (mesValue !== undefined && resolvedAnio === undefined) {
        const match = disponibilidad.meses.find((item) => item.mes === mesValue)
        resolvedAnio = match?.anio ?? disponibilidad.anios[0]
      }

      const query: EstadisticasFiltroQuery = {
        anio: resolvedAnio,
        mes: mesValue,
        categoriaIds:
          draftValues.categoriaIds.length > 0
            ? draftValues.categoriaIds
            : undefined,
      }
      setTemporalMode('mes')
      setDraftValues(filtrosToFormValues(query))
      await applyFilters(query)
    },
    [
      applyFilters,
      disponibilidad.anios,
      disponibilidad.meses,
      draftValues.anio,
      draftValues.categoriaIds,
    ],
  )

  const selectYearImmediate = useCallback(
    async (anioValue: number | undefined, keepMonth = false) => {
      let mesValue =
        keepMonth && draftValues.mes ? Number(draftValues.mes) : undefined

      if (anioValue !== undefined && mesValue !== undefined) {
        const validMonths = disponibilidad.mesesByAnio.get(anioValue) ?? []
        if (validMonths.length > 0 && !validMonths.includes(mesValue)) {
          mesValue = undefined
        }
      }

      const query: EstadisticasFiltroQuery = {
        anio: anioValue,
        mes: mesValue,
        categoriaIds:
          draftValues.categoriaIds.length > 0
            ? draftValues.categoriaIds
            : undefined,
      }
      setDraftValues(filtrosToFormValues(query))
      await applyFilters(query)
    },
    [
      applyFilters,
      disponibilidad.mesesByAnio,
      draftValues.categoriaIds,
      draftValues.mes,
    ],
  )

  const toggleCategoryImmediate = useCallback(
    async (categoriaId: number) => {
      const exists = draftValues.categoriaIds.includes(categoriaId)
      const nextIds = exists
        ? draftValues.categoriaIds.filter((id) => id !== categoriaId)
        : [...draftValues.categoriaIds, categoriaId].sort((a, b) => a - b)

      setDraftValues((prev) => ({
        ...prev,
        categoriaIds: nextIds,
      }))

      await toggleCategoryFilter(categoriaId)
    },
    [draftValues.categoriaIds, toggleCategoryFilter],
  )

  const quickPresets = useMemo<DynamicQuickPreset[]>(() => {
    const f = state.filtros
    const presets: DynamicQuickPreset[] = [
      {
        id: 'all',
        label: 'Todo el histórico',
        mode: 'mes',
        query: {},
        isActive: activeFiltersCount === 0,
      },
    ]

    if (!disponibilidad.isLoaded) return presets

    const latestWeek = disponibilidad.semanas[0]
    if (latestWeek) {
      presets.push({
        id: `week-${latestWeek.semanaKey}`,
        label: `Última semana (${formatWeekRangeLabel(latestWeek.fechaInicio, latestWeek.fechaFin)})`,
        mode: 'rango',
        query: {
          fechaInicio: latestWeek.fechaInicio,
          fechaFin: latestWeek.fechaFin,
        },
        isActive:
          f.fechaInicio === latestWeek.fechaInicio &&
          f.fechaFin === latestWeek.fechaFin,
      })
    }

    const latestMonth = disponibilidad.meses[0]
    if (latestMonth) {
      presets.push({
        id: `month-${latestMonth.periodo}`,
        label: `${formatMesNombre(latestMonth.mes)} ${latestMonth.anio}`,
        mode: 'mes',
        query: {
          anio: latestMonth.anio,
          mes: latestMonth.mes,
        },
        isActive:
          f.anio === latestMonth.anio &&
          f.mes === latestMonth.mes &&
          !f.fechaInicio &&
          !f.fechaFin,
      })
    }

    if (disponibilidad.meses.length >= 3) {
      const oldestOfThree = disponibilidad.meses[2]
      const newestOfThree = disponibilidad.meses[0]
      const startIso = `${oldestOfThree.anio}-${String(oldestOfThree.mes).padStart(2, '0')}-01`
      const endDay = new Date(newestOfThree.anio, newestOfThree.mes, 0).getDate()
      const endIso = `${newestOfThree.anio}-${String(newestOfThree.mes).padStart(2, '0')}-${String(endDay).padStart(2, '0')}`
      presets.push({
        id: `last3-${oldestOfThree.periodo}-${newestOfThree.periodo}`,
        label: 'Últimos 3 meses',
        mode: 'rango',
        query: {
          fechaInicio: startIso,
          fechaFin: endIso,
        },
        isActive: f.fechaInicio === startIso && f.fechaFin === endIso,
      })
    }

    const latestYear = disponibilidad.anios[0]
    const monthsInLatestYear =
      latestYear !== undefined
        ? (disponibilidad.mesesByAnio.get(latestYear) ?? [])
        : []
    if (latestYear !== undefined && monthsInLatestYear.length >= 2) {
      presets.push({
        id: `year-${latestYear}`,
        label: `Todo ${latestYear}`,
        mode: 'anio',
        query: { anio: latestYear },
        isActive:
          f.anio === latestYear &&
          f.mes === undefined &&
          !f.fechaInicio &&
          !f.fechaFin,
      })
    }

    return presets
  }, [activeFiltersCount, disponibilidad, state.filtros])

  const applyQuickPreset = useCallback(
    async (preset: DynamicQuickPreset) => {
      const categorias =
        draftValues.categoriaIds.length > 0
          ? draftValues.categoriaIds
          : undefined

      const query: EstadisticasFiltroQuery =
        preset.id === 'all'
          ? {}
          : {
              ...preset.query,
              categoriaIds: categorias,
            }

      setTemporalMode(preset.mode)
      setDraftValues(filtrosToFormValues(query))
      await applyFilters(query)
    },
    [applyFilters, draftValues.categoriaIds],
  )

  const clearTemporalFilter = useCallback(async () => {
    const query: EstadisticasFiltroQuery = {
      categoriaIds: state.filtros.categoriaIds,
    }
    setDraftValues(filtrosToFormValues(query))
    await applyFilters(query)
  }, [applyFilters, state.filtros.categoriaIds])

  return {
    draftValues,
    temporalMode,
    formState,
    formAction,
    isPending,
    fechaInicioRef,
    fechaFinRef,
    quickPresets,
    changeTemporalMode,
    updateField,
    selectMonthImmediate,
    selectYearImmediate,
    toggleCategoryImmediate,
    applyQuickPreset,
    clearTemporalFilter,
  }
}
