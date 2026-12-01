import { API_ENDPOINTS } from '../../core/config/api.config'
import { httpClient } from '../../core/services/http.client'
import type {
  CargaMensualAdminDto,
  EliminarCargaResponse,
} from '../models/carga.model'

export const cargasService = {
  async listarCargas(signal?: AbortSignal): Promise<CargaMensualAdminDto[]> {
    return httpClient.get<CargaMensualAdminDto[]>(API_ENDPOINTS.REPORTES.CARGAS, {
      signal,
    })
  },

  async eliminarCarga(
    id: number,
    signal?: AbortSignal,
  ): Promise<EliminarCargaResponse> {
    return httpClient.delete<EliminarCargaResponse>(
      API_ENDPOINTS.REPORTES.CARGA_BY_ID(id),
      { signal },
    )
  },
}
