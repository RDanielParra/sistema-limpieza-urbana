import { createContext } from 'react'
import type {
  ConfirmarReporteResponse,
  RegistroPrevisualizacionDto,
  ReportesCaptureState,
} from '../models/reporte.model'

export interface ReportesContextValue {
  state: ReportesCaptureState
  startExcelUpload: (file: File) => void
  cancelUpload: () => void
  updateRow: (
    idTemporal: string,
    changes: Partial<Omit<RegistroPrevisualizacionDto, 'idTemporal' | 'kg'>>,
  ) => void
  toggleActivity: (idTemporal: string, code: string) => void
  setCustomActivity: (idTemporal: string, customText: string) => void
  addRow: (hoja: string) => void
  deleteRow: (idTemporal: string) => void
  setPeriod: (mes: number | null, anio: number | null) => void
  completeConfirmation: (response: ConfirmarReporteResponse) => void
  resetCapture: () => void
  refreshRecentLoads: () => void
}

export const ReportesContext = createContext<ReportesContextValue | null>(null)
