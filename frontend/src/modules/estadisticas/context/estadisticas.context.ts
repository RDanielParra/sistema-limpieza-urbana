import { createContext, type RefObject } from 'react'
import type {
  DisponibilidadTemporal,
  EstadisticasFiltroQuery,
  EstadisticasState,
  MetricaEstadistica,
  SerieTemporalModo,
} from '../models/estadisticas.model'

export interface EstadisticasContextValue {
  state: EstadisticasState
  disponibilidad: DisponibilidadTemporal
  totalRegistrosFiltrados: number
  totalPaginas: number
  activeFiltersCount: number
  tableSectionRef: RefObject<HTMLElement | null>
  applyFilters: (filtros: EstadisticasFiltroQuery) => Promise<void>
  resetFilters: () => Promise<void>
  toggleCategoryFilter: (categoriaId: number) => Promise<void>
  refreshDashboard: () => Promise<void>
  setMetricaActiva: (metrica: MetricaEstadistica) => void
  setModoSerie: (modo: SerieTemporalModo) => void
  goToPage: (pagina: number, scrollToTable?: boolean) => Promise<void>
  changePageSize: (tamanoPagina: number) => Promise<void>
  scrollToRegistros: () => void
  clearErrors: () => void
}

export const EstadisticasContext =
  createContext<EstadisticasContextValue | null>(null)
