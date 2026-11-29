import { useContext } from 'react'
import {
  ReportesContext,
  type ReportesContextValue,
} from '../context/reportes.context'

export function useReportesController(): ReportesContextValue {
  const context = useContext(ReportesContext)

  if (!context) {
    throw new Error(
      'useReportesController debe utilizarse dentro de un <ReportesProvider>.',
    )
  }

  return context
}
