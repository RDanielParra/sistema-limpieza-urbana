export interface EstadisticasFiltroQuery {
  fechaInicio?: string
  fechaFin?: string
  mes?: number
  anio?: number
  categoriaIds?: number[]
}

export interface TotalesAcumuladosDto {
  totalRegistros: number
  ml: number
  m2: number
  m3: number
  kg: number
}

export interface EstadisticaCategoriaDto {
  categoriaId: number
  categoria: string
  totalRegistros: number
  ml: number
  m2: number
  m3: number
  kg: number
}

export interface EstadisticaActividadDto {
  actividadId: number
  clave: string
  actividad: string
  totalRegistros: number
  ml: number
  m2: number
  m3: number
  kg: number
}

export interface SerieFechaDto {
  fecha: string
  totalRegistros: number
  ml: number
  m2: number
  m3: number
  kg: number
}

export interface SerieMesDto {
  anio: number
  mes: number
  periodo: string
  totalRegistros: number
  ml: number
  m2: number
  m3: number
  kg: number
}

export interface CategoriaCatalogoDto {
  id: number
  nombre: string
  descripcion: string | null
}

export interface EstadisticasResponse {
  totales: TotalesAcumuladosDto
  porCategoria: EstadisticaCategoriaDto[]
  porActividad: EstadisticaActividadDto[]
  seriesPorFecha: SerieFechaDto[]
  seriesPorMes: SerieMesDto[]
}

export interface RegistroOperativoConsultaDto {
  id: number
  cargaId: number
  fecha: string
  noCuadrilla: number | null
  ubicacion: string
  solicitadoRaw: string
  numeroOficio: string | null
  categoria: string
  actividades: string[]
  ml: number
  m2: number
  m3: number
  kg: number
}
