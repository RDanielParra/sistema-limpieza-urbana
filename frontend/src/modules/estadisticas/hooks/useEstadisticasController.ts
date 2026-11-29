import { useContext } from 'react'
import {
  EstadisticasContext,
  type EstadisticasContextValue,
} from '../context/estadisticas.context'

export function useEstadisticasController(): EstadisticasContextValue {
  const context = useContext(EstadisticasContext)

  if (!context) {
    throw new Error(
      'useEstadisticasController debe utilizarse dentro de un <EstadisticasProvider>.',
    )
  }

  return context
}
