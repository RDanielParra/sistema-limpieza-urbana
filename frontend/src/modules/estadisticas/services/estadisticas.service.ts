import { API_BASE_URL, API_ENDPOINTS, HTTP_UPLOAD_TIMEOUT_MS } from '../../core/config/api.config'
import { httpClient, type HttpQueryParams } from '../../core/services/http.client'
import type {
  CategoriaCatalogoDto,
  EstadisticasBusquedaQuery,
  EstadisticasBusquedaResultado,
  EstadisticasFiltroQuery,
  EstadisticasResponse,
  MetricaEstadistica,
  RegistroOperativoConsultaDto,
  RegistrosPaginadosResponse,
  TipoComparativa,
} from '../models/estadisticas.model'
import { triggerBlobDownload } from '../utils/exportEstadisticas'

export interface ComparativaExcelPayload {
  tipo: TipoComparativa
  metrica: MetricaEstadistica
  etiquetaA: string
  etiquetaB: string
  filtroA: EstadisticasFiltroQuery
  filtroB: EstadisticasFiltroQuery
}

export const ESTADISTICAS_ENDPOINT = `${API_BASE_URL}${API_ENDPOINTS.ESTADISTICAS.BASE}`
export const ESTADISTICAS_CATEGORIAS_ENDPOINT = `${API_BASE_URL}${API_ENDPOINTS.ESTADISTICAS.CATEGORIAS}`
export const ESTADISTICAS_REGISTROS_ENDPOINT = `${API_BASE_URL}${API_ENDPOINTS.ESTADISTICAS.REGISTROS}`

const MAX_BUSQUEDA_TEXTO_LENGTH = 150
const MAX_REGISTROS_LIMITE = 100

export interface EstadisticasRequestOptions {
  signal?: AbortSignal
}

function validarFiltro(filtro: EstadisticasFiltroQuery): void {
  if (filtro.mes !== undefined && (filtro.mes < 1 || filtro.mes > 12)) {
    throw new Error("El parámetro 'mes' debe estar entre 1 y 12.")
  }

  if (
    filtro.fechaInicio &&
    filtro.fechaFin &&
    filtro.fechaInicio > filtro.fechaFin
  ) {
    throw new Error("La 'fechaInicio' no puede ser mayor que 'fechaFin'.")
  }
}

function buildFiltroQuery(filtro: EstadisticasFiltroQuery): HttpQueryParams {
  return {
    fechaInicio: filtro.fechaInicio,
    fechaFin: filtro.fechaFin,
    mes: filtro.mes,
    anio: filtro.anio,
    categoriaIds:
      filtro.categoriaIds && filtro.categoriaIds.length > 0
        ? filtro.categoriaIds
        : undefined,
  }
}

function clampLimite(limite: number): number {
  return Math.max(1, Math.min(MAX_REGISTROS_LIMITE, Math.trunc(limite)))
}

function clampOffset(offset: number): number {
  return Math.max(0, Math.trunc(offset))
}

export const estadisticasService = {
  async obtenerCategorias(
    options?: EstadisticasRequestOptions,
  ): Promise<CategoriaCatalogoDto[]> {
    return httpClient.get<CategoriaCatalogoDto[]>(
      API_ENDPOINTS.ESTADISTICAS.CATEGORIAS,
      { signal: options?.signal },
    )
  },

  async obtenerEstadisticas(
    filtro: EstadisticasFiltroQuery = {},
    options?: EstadisticasRequestOptions,
  ): Promise<EstadisticasResponse> {
    validarFiltro(filtro)

    return httpClient.get<EstadisticasResponse>(
      API_ENDPOINTS.ESTADISTICAS.BASE,
      {
        query: buildFiltroQuery(filtro),
        signal: options?.signal,
      },
    )
  },

  async listarRegistros(
    filtro: EstadisticasFiltroQuery = {},
    limite = 25,
    offset = 0,
    options?: EstadisticasRequestOptions,
  ): Promise<RegistroOperativoConsultaDto[]> {
    validarFiltro(filtro)

    const response = await httpClient.get<RegistrosPaginadosResponse>(
      API_ENDPOINTS.ESTADISTICAS.REGISTROS,
      {
        query: {
          ...buildFiltroQuery(filtro),
          limite: clampLimite(limite),
          offset: clampOffset(offset),
        },
        signal: options?.signal,
      },
    )

    return response.items ?? []
  },

  async buscarRegistros(
    busqueda: EstadisticasBusquedaQuery = {},
    limite = 15,
    offset = 0,
    options?: EstadisticasRequestOptions,
  ): Promise<EstadisticasBusquedaResultado> {
    validarFiltro({
      fechaInicio: busqueda.fechaInicio,
      fechaFin: busqueda.fechaFin,
      categoriaIds: busqueda.categoriaIds,
    })

    if (busqueda.noCuadrilla !== undefined && busqueda.noCuadrilla <= 0) {
      throw new Error("El parámetro 'noCuadrilla' debe ser mayor o igual a 1.")
    }

    const textoLimpio = busqueda.texto?.trim()
    if (textoLimpio && textoLimpio.length > MAX_BUSQUEDA_TEXTO_LENGTH) {
      throw new Error(
        `El texto de búsqueda no puede exceder ${MAX_BUSQUEDA_TEXTO_LENGTH} caracteres.`,
      )
    }

    const response = await httpClient.get<RegistrosPaginadosResponse>(
      API_ENDPOINTS.ESTADISTICAS.REGISTROS,
      {
        query: {
          ...buildFiltroQuery({
            fechaInicio: busqueda.fechaInicio,
            fechaFin: busqueda.fechaFin,
            categoriaIds: busqueda.categoriaIds,
          }),
          texto: textoLimpio || undefined,
          noCuadrilla: busqueda.noCuadrilla,
          limite: clampLimite(limite),
          offset: clampOffset(offset),
        },
        signal: options?.signal,
      },
    )

    return {
      items: response.items ?? [],
      total: response.total ?? 0,
      totales: response.totales ?? {
        totalRegistros: 0,
        ml: 0,
        m2: 0,
        m3: 0,
        kg: 0,
      },
    }
  },

  async exportarRegistrosCsv(
    filtro: EstadisticasFiltroQuery & EstadisticasBusquedaQuery = {},
    options?: EstadisticasRequestOptions,
  ): Promise<void> {
    validarFiltro(filtro)

    if (filtro.noCuadrilla !== undefined && filtro.noCuadrilla <= 0) {
      throw new Error("El parámetro 'noCuadrilla' debe ser mayor o igual a 1.")
    }

    const textoLimpio = filtro.texto?.trim()
    if (textoLimpio && textoLimpio.length > MAX_BUSQUEDA_TEXTO_LENGTH) {
      throw new Error(
        `El texto de búsqueda no puede exceder ${MAX_BUSQUEDA_TEXTO_LENGTH} caracteres.`,
      )
    }

    const { blob, filename } = await httpClient.getBlob(
      API_ENDPOINTS.ESTADISTICAS.EXPORTAR,
      {
        query: {
          ...buildFiltroQuery(filtro),
          texto: textoLimpio || undefined,
          noCuadrilla: filtro.noCuadrilla,
        },
        signal: options?.signal,
        timeoutMs: HTTP_UPLOAD_TIMEOUT_MS,
      },
    )

    triggerBlobDownload(blob, filename ?? 'limpieza_urbana_registros.csv')
  },

  async exportarResumenExcel(
    filtro: EstadisticasFiltroQuery = {},
    metrica: MetricaEstadistica = 'kg',
    options?: EstadisticasRequestOptions,
  ): Promise<void> {
    validarFiltro(filtro)

    const { blob, filename } = await httpClient.getBlob(
      API_ENDPOINTS.ESTADISTICAS.EXPORTAR_EXCEL,
      {
        query: {
          ...buildFiltroQuery(filtro),
          metrica,
        },
        signal: options?.signal,
        timeoutMs: HTTP_UPLOAD_TIMEOUT_MS,
      },
    )

    triggerBlobDownload(blob, filename ?? 'estadisticas_limpieza.xlsx')
  },

  async exportarComparativaExcel(
    payload: ComparativaExcelPayload,
    options?: EstadisticasRequestOptions,
  ): Promise<void> {
    validarFiltro(payload.filtroA)
    validarFiltro(payload.filtroB)

    const { blob, filename } = await httpClient.postBlob(
      API_ENDPOINTS.ESTADISTICAS.EXPORTAR_COMPARATIVA_EXCEL,
      payload,
      {
        signal: options?.signal,
        timeoutMs: HTTP_UPLOAD_TIMEOUT_MS,
      },
    )

    triggerBlobDownload(blob, filename ?? 'comparativa_limpieza.xlsx')
  },

  async exportarBuscadorExcel(
    filtro: EstadisticasFiltroQuery & EstadisticasBusquedaQuery = {},
    options?: EstadisticasRequestOptions,
  ): Promise<void> {
    validarFiltro(filtro)

    if (filtro.noCuadrilla !== undefined && filtro.noCuadrilla <= 0) {
      throw new Error("El parámetro 'noCuadrilla' debe ser mayor o igual a 1.")
    }

    const textoLimpio = filtro.texto?.trim()
    if (textoLimpio && textoLimpio.length > MAX_BUSQUEDA_TEXTO_LENGTH) {
      throw new Error(
        `El texto de búsqueda no puede exceder ${MAX_BUSQUEDA_TEXTO_LENGTH} caracteres.`,
      )
    }

    const { blob, filename } = await httpClient.getBlob(
      API_ENDPOINTS.ESTADISTICAS.EXPORTAR_BUSCADOR_EXCEL,
      {
        query: {
          ...buildFiltroQuery(filtro),
          texto: textoLimpio || undefined,
          noCuadrilla: filtro.noCuadrilla,
        },
        signal: options?.signal,
        timeoutMs: HTTP_UPLOAD_TIMEOUT_MS,
      },
    )

    triggerBlobDownload(blob, filename ?? 'busqueda_limpieza.xlsx')
  },
}
