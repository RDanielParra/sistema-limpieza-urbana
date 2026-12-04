import { API_ENDPOINTS } from '../../core/config/api.config'
import { httpClient } from '../../core/services/http.client'
import type {
  CargaMensualAdminDto,
  EliminarCargaResponse,
  SolicitudEliminacionCargaDto,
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

  async solicitarEliminacion(
    cargaId: number,
    motivo: string,
  ): Promise<SolicitudEliminacionCargaDto> {
    return httpClient.post<SolicitudEliminacionCargaDto>(
      API_ENDPOINTS.REPORTES.SOLICITAR_ELIMINACION(cargaId),
      { motivo: motivo.trim() },
    )
  },

  async listarSolicitudesEliminacion(
    signal?: AbortSignal,
  ): Promise<SolicitudEliminacionCargaDto[]> {
    return httpClient.get<SolicitudEliminacionCargaDto[]>(
      API_ENDPOINTS.REPORTES.SOLICITUDES_ELIMINACION,
      { signal },
    )
  },

  async aprobarSolicitud(solicitudId: number): Promise<EliminarCargaResponse> {
    return httpClient.post<EliminarCargaResponse>(
      API_ENDPOINTS.REPORTES.APROBAR_SOLICITUD(solicitudId),
      {},
    )
  },

  async rechazarSolicitud(
    solicitudId: number,
    comentario?: string,
  ): Promise<SolicitudEliminacionCargaDto> {
    return httpClient.post<SolicitudEliminacionCargaDto>(
      API_ENDPOINTS.REPORTES.RECHAZAR_SOLICITUD(solicitudId),
      { comentario: comentario?.trim() || null },
    )
  },
}
