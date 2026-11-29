import {
  API_BASE_URL,
  API_ENDPOINTS,
  HTTP_UPLOAD_TIMEOUT_MS,
} from '../../core/config/api.config'
import { httpClient } from '../../core/services/http.client'
import type {
  CargaMensualDto,
  ConfirmarReporteRequest,
  ConfirmarReporteResponse,
  PrevisualizarReporteResponse,
  ProcessingStepInfo,
} from '../models/reporte.model'

export const REPORTES_PREVIEW_ENDPOINT = `${API_BASE_URL}${API_ENDPOINTS.REPORTES.PREVISUALIZAR}`
export const REPORTES_CONFIRM_ENDPOINT = `${API_BASE_URL}${API_ENDPOINTS.REPORTES.CONFIRMAR}`
export const REPORTES_CARGAS_ENDPOINT = `${API_BASE_URL}${API_ENDPOINTS.REPORTES.CARGAS}`

export const MAX_EXCEL_FILE_BYTES = 10 * 1024 * 1024 // 10 MB

export interface PrevisualizarExcelOptions {
  signal?: AbortSignal
  onProgress?: (info: ProcessingStepInfo) => void
}

export const reportesService = {
  async previsualizarExcel(
    file: File,
    options: PrevisualizarExcelOptions = {},
  ): Promise<PrevisualizarReporteResponse> {
    const extension = file.name.split('.').pop()?.toLowerCase() ?? ''
    if (extension !== 'xlsx' && extension !== 'xls') {
      throw new Error('Formato no soportado. Selecciona un archivo .xlsx o .xls.')
    }

    if (file.size === 0) {
      throw new Error('El archivo seleccionado está vacío.')
    }

    if (file.size > MAX_EXCEL_FILE_BYTES) {
      throw new Error('El archivo excede el tamaño máximo permitido de 10 MB.')
    }

    const formData = new FormData()
    formData.append('archivo', file)

    options.onProgress?.({
      progress: 18,
      stageLabel: 'Enviando archivo al servidor',
      detail: `Transfiriendo ${file.name} para análisis en el backend...`,
    })

    const timers: number[] = []
    if (options.onProgress) {
      const stages: readonly { afterMs: number; info: ProcessingStepInfo }[] = [
        {
          afterMs: 1_500,
          info: {
            progress: 45,
            stageLabel: 'Servidor procesando el archivo Excel',
            detail:
              'Extrayendo hojas diarias, cuadrillas, actividades y métricas...',
          },
        },
        {
          afterMs: 7_000,
          info: {
            progress: 68,
            stageLabel: 'Esperando respuesta del servidor',
            detail:
              'Si el servidor estuvo inactivo, puede tardar hasta 60 segundos en iniciar...',
          },
        },
        {
          afterMs: 22_000,
          info: {
            progress: 82,
            stageLabel: 'Procesamiento en curso',
            detail:
              'Analizando registros y preparando la tabla editable para revisión...',
          },
        },
      ]

      for (const stage of stages) {
        const timerId = window.setTimeout(() => {
          if (!options.signal?.aborted) {
            options.onProgress?.(stage.info)
          }
        }, stage.afterMs)
        timers.push(timerId)
      }
    }

    try {
      const preview = await httpClient.post<PrevisualizarReporteResponse>(
        API_ENDPOINTS.REPORTES.PREVISUALIZAR,
        formData,
        {
          signal: options.signal,
          timeoutMs: HTTP_UPLOAD_TIMEOUT_MS,
        },
      )

      options.onProgress?.({
        progress: 100,
        stageLabel: 'Procesamiento completado',
        detail: 'Tabla lista para revisión y edición.',
      })

      return preview
    } finally {
      for (const timerId of timers) {
        window.clearTimeout(timerId)
      }
    }
  },

  async confirmarCarga(
    request: ConfirmarReporteRequest,
    signal?: AbortSignal,
  ): Promise<ConfirmarReporteResponse> {
    return httpClient.post<ConfirmarReporteResponse>(
      API_ENDPOINTS.REPORTES.CONFIRMAR,
      request,
      {
        signal,
        timeoutMs: HTTP_UPLOAD_TIMEOUT_MS,
      },
    )
  },

  async listarCargas(signal?: AbortSignal): Promise<CargaMensualDto[]> {
    return httpClient.get<CargaMensualDto[]>(API_ENDPOINTS.REPORTES.CARGAS, {
      signal,
    })
  },
}
