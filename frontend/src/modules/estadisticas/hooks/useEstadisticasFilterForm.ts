import { useActionState, useCallback, useRef, useState } from 'react'
import {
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

export type QuickFilterPreset =
  | 'all'
  | 'last_week_oct'
  | 'oct_2026'
  | 'q3_2026'
  | '2026'
  | '2025'

export function useEstadisticasFilterForm() {
  const { state, applyFilters, resetFilters } = useEstadisticasController()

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

    const mode = String(formData.get('temporalMode') ?? temporalMode) as FiltroTemporalModo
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
      const resolvedAnio =
        anioValue !== undefined
          ? anioValue
          : draftValues.anio
            ? Number(draftValues.anio)
            : mesValue !== undefined
              ? 2026
              : undefined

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
    [applyFilters, draftValues.anio, draftValues.categoriaIds],
  )

  const selectYearImmediate = useCallback(
    async (anioValue: number | undefined, keepMonth = false) => {
      const mesValue =
        keepMonth && draftValues.mes ? Number(draftValues.mes) : undefined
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
    [applyFilters, draftValues.mes, draftValues.categoriaIds],
  )

  const toggleCategoryImmediate = useCallback(
    async (categoriaId: number) => {
      const exists = draftValues.categoriaIds.includes(categoriaId)
      const nextIds = exists
        ? draftValues.categoriaIds.filter((id) => id !== categoriaId)
        : [...draftValues.categoriaIds, categoriaId].sort((a, b) => a - b)

      const nextDraft: EstadisticasFilterFormValues = {
        ...draftValues,
        categoriaIds: nextIds,
      }
      setDraftValues(nextDraft)

      const query: EstadisticasFiltroQuery = {
        ...state.filtros,
        categoriaIds: nextIds.length > 0 ? nextIds : undefined,
      }
      await applyFilters(query)
    },
    [applyFilters, draftValues, state.filtros],
  )

  const applyQuickPreset = useCallback(
    async (preset: QuickFilterPreset) => {
      const categorias =
        draftValues.categoriaIds.length > 0
          ? draftValues.categoriaIds
          : undefined

      let query: EstadisticasFiltroQuery = { categoriaIds: categorias }
      let nextMode: FiltroTemporalModo = 'mes'

      if (preset === 'all') {
        query = {}
        nextMode = 'mes'
      } else if (preset === '2026') {
        query = { anio: 2026, categoriaIds: categorias }
        nextMode = 'anio'
      } else if (preset === '2025') {
        query = { anio: 2025, categoriaIds: categorias }
        nextMode = 'anio'
      } else if (preset === 'q3_2026') {
        query = {
          fechaInicio: '2026-07-01',
          fechaFin: '2026-09-30',
          categoriaIds: categorias,
        }
        nextMode = 'rango'
      } else if (preset === 'oct_2026') {
        query = { anio: 2026, mes: 10, categoriaIds: categorias }
        nextMode = 'mes'
      } else if (preset === 'last_week_oct') {
        query = {
          fechaInicio: '2026-10-19',
          fechaFin: '2026-10-25',
          categoriaIds: categorias,
        }
        nextMode = 'rango'
      }

      setTemporalMode(nextMode)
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
    changeTemporalMode,
    updateField,
    selectMonthImmediate,
    selectYearImmediate,
    toggleCategoryImmediate,
    applyQuickPreset,
    clearTemporalFilter,
  }
}
