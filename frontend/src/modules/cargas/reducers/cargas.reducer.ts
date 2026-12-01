import type {
  CargasAdminAction,
  CargasAdminState,
} from '../models/carga.model'

export const INITIAL_CARGAS_STATE: CargasAdminState = {
  cargas: [],
  isLoading: true,
  deletingCargaId: null,
  yearFilter: 'ALL',
  searchTerm: '',
  error: null,
  feedback: null,
}

export function cargasReducer(
  state: CargasAdminState,
  action: CargasAdminAction,
): CargasAdminState {
  switch (action.type) {
    case 'FETCH_START':
      return {
        ...state,
        isLoading: true,
        error: null,
      }

    case 'FETCH_SUCCESS':
      return {
        ...state,
        isLoading: false,
        cargas: action.payload,
        error: null,
      }

    case 'FETCH_ERROR':
      return {
        ...state,
        isLoading: false,
        error: action.payload,
      }

    case 'SET_YEAR_FILTER':
      return {
        ...state,
        yearFilter: action.payload,
      }

    case 'SET_SEARCH':
      return {
        ...state,
        searchTerm: action.payload,
      }

    case 'DELETE_START':
      return {
        ...state,
        deletingCargaId: action.payload,
        error: null,
        feedback: null,
      }

    case 'DELETE_SUCCESS':
      return {
        ...state,
        deletingCargaId: null,
        cargas: state.cargas.filter((item) => item.id !== action.payload.id),
        feedback: action.payload.message,
        error: null,
      }

    case 'DELETE_ERROR':
      return {
        ...state,
        deletingCargaId: null,
        error: action.payload,
      }

    case 'CLEAR_FEEDBACK':
      return {
        ...state,
        error: null,
        feedback: null,
      }

    default:
      return state
  }
}
