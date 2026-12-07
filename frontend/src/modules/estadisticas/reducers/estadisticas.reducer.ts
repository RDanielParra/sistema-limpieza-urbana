import {
  EMPTY_DISPONIBILIDAD_TEMPORAL,
  getAdaptiveSeriesConfig,
  type EstadisticasAction,
  type EstadisticasState,
} from '../models/estadisticas.model'

export const INITIAL_ESTADISTICAS_STATE: EstadisticasState = {
  filtros: {},
  filtrosCargados: null,
  categorias: [],
  disponibilidad: EMPTY_DISPONIBILIDAD_TEMPORAL,
  estadisticas: null,
  porCategoriaPeriodo: [],
  registros: [],
  metricaActiva: 'kg',
  modoSerie: 'mes',
  paginaActual: 1,
  tamanoPagina: 10,
  isLoadingDashboard: true,
  isLoadingRegistros: false,
  isLoadingCategorias: true,
  errorDashboard: null,
  errorRegistros: null,
  ultimaActualizacion: null,
}

export function estadisticasReducer(
  state: EstadisticasState,
  action: EstadisticasAction,
): EstadisticasState {
  switch (action.type) {
    case 'LOAD_CATEGORIAS_START':
      return {
        ...state,
        isLoadingCategorias: true,
      }

    case 'LOAD_CATEGORIAS_SUCCESS':
      return {
        ...state,
        categorias: action.payload,
        isLoadingCategorias: false,
      }

    case 'LOAD_CATEGORIAS_ERROR':
      return {
        ...state,
        isLoadingCategorias: false,
        errorDashboard: action.payload,
      }

    case 'APPLY_FILTERS':
      return {
        ...state,
        filtros: action.payload,
        paginaActual: 1,
        errorDashboard: null,
        errorRegistros: null,
      }

    case 'RESET_FILTERS':
      return {
        ...state,
        filtros: {},
        paginaActual: 1,
        errorDashboard: null,
        errorRegistros: null,
      }

    case 'FETCH_DASHBOARD_START':
      return {
        ...state,
        isLoadingDashboard: true,
        errorDashboard: null,
        errorRegistros: null,
      }

    case 'FETCH_DASHBOARD_SUCCESS': {
      const adaptive = getAdaptiveSeriesConfig(
        action.payload.filtros,
        action.payload.estadisticas,
      )
      const hasCategoryFilter = Boolean(
        action.payload.filtros.categoriaIds &&
          action.payload.filtros.categoriaIds.length > 0,
      )
      const nextPorCategoriaPeriodo =
        action.payload.porCategoriaPeriodo ??
        (!hasCategoryFilter
          ? action.payload.estadisticas.porCategoria
          : state.porCategoriaPeriodo)

      return {
        ...state,
        filtrosCargados: action.payload.filtros,
        estadisticas: action.payload.estadisticas,
        porCategoriaPeriodo: nextPorCategoriaPeriodo,
        registros: action.payload.registros,
        disponibilidad: action.payload.disponibilidad ?? state.disponibilidad,
        modoSerie: adaptive.recommendedModo,
        isLoadingDashboard: false,
        isLoadingRegistros: false,
        errorDashboard: null,
        errorRegistros: null,
        ultimaActualizacion: action.payload.updatedAt,
      }
    }

    case 'FETCH_DASHBOARD_ERROR':
      return {
        ...state,
        isLoadingDashboard: false,
        isLoadingRegistros: false,
        errorDashboard: action.payload,
      }

    case 'FETCH_REGISTROS_START':
      return {
        ...state,
        paginaActual: action.payload.pagina,
        tamanoPagina: action.payload.tamanoPagina,
        isLoadingRegistros: true,
        errorRegistros: null,
      }

    case 'FETCH_REGISTROS_SUCCESS':
      return {
        ...state,
        registros: action.payload,
        isLoadingRegistros: false,
        errorRegistros: null,
      }

    case 'FETCH_REGISTROS_ERROR':
      return {
        ...state,
        isLoadingRegistros: false,
        errorRegistros: action.payload,
      }

    case 'SET_METRICA':
      return {
        ...state,
        metricaActiva: action.payload,
      }

    case 'SET_MODO_SERIE':
      return {
        ...state,
        modoSerie: action.payload,
      }

    case 'CLEAR_ERRORS':
      return {
        ...state,
        errorDashboard: null,
        errorRegistros: null,
      }

    default:
      return state
  }
}
