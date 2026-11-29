import {
  API_BASE_URL,
  API_ENDPOINTS,
  DEFAULT_KG_PER_M3,
} from '../../core/config/api.config'
import {
  ACTIVIDADES_CATALOGO,
  type CategoriaCatalogoDto,
  type EstadisticaActividadDto,
  type EstadisticaCategoriaDto,
  type EstadisticasBusquedaQuery,
  type EstadisticasBusquedaResultado,
  type EstadisticasFiltroQuery,
  type EstadisticasResponse,
  type RegistroOperativoConsultaDto,
  type SerieFechaDto,
  type SerieMesDto,
  type TotalesAcumuladosDto,
} from '../models/estadisticas.model'

/**
 * Endpoints preparados para la futura conexión con EstadisticasController.cs.
 */
export const ESTADISTICAS_ENDPOINT = `${API_BASE_URL}${API_ENDPOINTS.ESTADISTICAS.BASE}`
export const ESTADISTICAS_CATEGORIAS_ENDPOINT = `${API_BASE_URL}${API_ENDPOINTS.ESTADISTICAS.CATEGORIAS}`
export const ESTADISTICAS_REGISTROS_ENDPOINT = `${API_BASE_URL}${API_ENDPOINTS.ESTADISTICAS.REGISTROS}`

export const MOCK_CATEGORIAS: readonly CategoriaCatalogoDto[] = [
  {
    id: 1,
    nombre: 'Recorrido Diario',
    descripcion: 'Rutas programadas de limpieza, barrido y deshierbe en vialidades.',
  },
  {
    id: 2,
    nombre: 'CIGA',
    descripcion: 'Reportes ciudadanos canalizados a través del Centro Integral de Gestión y Atención.',
  },
  {
    id: 3,
    nombre: 'OFICIO',
    descripcion: 'Solicitudes formales de escuelas, dependencias municipales y comités vecinales.',
  },
  {
    id: 4,
    nombre: 'Otros',
    descripcion: 'Operativos especiales, jornadas comunitarias y apoyos extraordinarios.',
  },
] as const

const CATEGORIA_ID_BY_NAME: Record<string, number> = {
  'Recorrido Diario': 1,
  CIGA: 2,
  OFICIO: 3,
  Otros: 4,
}

const UBICACIONES_NLD = [
  'Av. Reforma entre Paseo Colón y Calzada de los Héroes, Col. Jardín',
  'Blvd. Colosio tramo Puente Juárez a Av. Guerrero, Sector Centro',
  'Río Pánuco, 15 de Septiembre y Morelia, Col. Campestre',
  'Av. César López de Lara y Calle Hidalgo, Col. Guerrero',
  'Calz. de los Héroes y Av. Eva Sámano, Col. La Fe',
  'Calle Venezuela y Av. Monterrey, Col. Matamoros',
  'Blvd. Canseco acceso Reservas Territoriales, Sector Poniente',
  'Av. Tecnológico y Calle Chihuahua, Col. Infonavit Fundadores',
  'Calle Pino Suárez y Jesús Carranza, Col. Victoria',
  'Segundo Anillo Periférico tramo Carretera Aeropuerto, Col. El Progreso',
  'Av. Vicente Guerrero y Calle Bolívar, Col. Juárez',
  'Calle Lincoln y Reynosa, Col. Ojo Caliente',
  'Av. Municipio Libre y Calle Mazatlán, Col. Mirador',
  'Blvd. Rea y Av. Monterrey, Col. Los Fresnos',
  'Calle Maclovio Herrera y Morelos, Zona Centro',
  'Av. Lago de Chapala y Río Bravo, Col. Los Encinos',
  'Calle Arteaga y Santos Degollado, Col. Independencia',
  'Prolongación Monterrey y Blvd. Universidad, Col. Palmares',
  'Calle Perú y Leandro Valle, Col. Guerrero',
  'Av. Emiliano Zapata y Calle 5 de Febrero, Col. Nueva Era',
  'Calle Coahuila y Tamaulipas, Col. Buenavista',
  'Av. Paseo Loma Real y Calle San Antonio, Col. Villas de San Miguel',
  'Calle González y Ocampo, Sector Aduana',
  'Av. Carlos Cantú Rosas y Calle Guanajuato, Col. Hidalgo',
] as const

const SOLICITANTES_RECORRIDO = [
  'Lic. Patricio Cantú Benavidez',
  'Ing. Rubén Darío Garza',
  'Coord. Sector Norte — Recorrido Diario',
  'Coord. Sector Poniente — Recorrido Diario',
  'Coord. Vialidades Primarias — Recorrido Diario',
] as const

const SOLICITANTES_OTROS = [
  'Jornada Nuevo Laredo Limpio',
  'Operativo Limpieza de Arroyos',
  'Apoyo Evento Cívico Plaza Hidalgo',
  'Brigada Especial de Descacharrización',
] as const

const COMBOS_ACTIVIDADES: readonly (readonly string[])[] = [
  ['BM', 'PB', 'LB'],
  ['BM', 'CZ', 'PB', 'LB'],
  ['CZ', 'LB', 'LR'],
  ['BM', 'CZ', 'LT', 'LB'],
  ['PB', 'LB', 'LE'],
  ['BM', 'PB', 'LB', 'LR'],
  ['CZ', 'PB', 'LE', 'LT'],
  ['BM', 'CZ', 'PB', 'LB', 'LR'],
  ['LB', 'LE', 'LT'],
  ['BM', 'CZ', 'PB'],
] as const

interface PeriodSeed {
  anio: number
  mes: number
  cargaId: number
  registrosMes: number
  factorTemporada: number
}

const PERIOD_SEEDS: readonly PeriodSeed[] = [
  { anio: 2025, mes: 7, cargaId: 90, registrosMes: 10, factorTemporada: 0.92 },
  { anio: 2025, mes: 8, cargaId: 91, registrosMes: 11, factorTemporada: 0.96 },
  { anio: 2025, mes: 9, cargaId: 92, registrosMes: 12, factorTemporada: 1.05 },
  { anio: 2025, mes: 10, cargaId: 93, registrosMes: 13, factorTemporada: 1.08 },
  { anio: 2025, mes: 11, cargaId: 94, registrosMes: 12, factorTemporada: 0.98 },
  { anio: 2025, mes: 12, cargaId: 95, registrosMes: 11, factorTemporada: 0.89 },
  { anio: 2026, mes: 1, cargaId: 96, registrosMes: 12, factorTemporada: 0.95 },
  { anio: 2026, mes: 2, cargaId: 97, registrosMes: 12, factorTemporada: 1.01 },
  { anio: 2026, mes: 3, cargaId: 98, registrosMes: 14, factorTemporada: 1.12 },
  { anio: 2026, mes: 4, cargaId: 99, registrosMes: 14, factorTemporada: 1.16 },
  { anio: 2026, mes: 5, cargaId: 100, registrosMes: 15, factorTemporada: 1.22 },
  { anio: 2026, mes: 6, cargaId: 101, registrosMes: 14, factorTemporada: 1.14 },
  { anio: 2026, mes: 7, cargaId: 102, registrosMes: 15, factorTemporada: 1.18 },
  { anio: 2026, mes: 8, cargaId: 103, registrosMes: 16, factorTemporada: 1.25 },
  { anio: 2026, mes: 9, cargaId: 104, registrosMes: 17, factorTemporada: 1.3 },
  { anio: 2026, mes: 10, cargaId: 105, registrosMes: 16, factorTemporada: 1.24 },
] as const

function round2(value: number): number {
  return Math.round(value * 100) / 100
}

function pseudoRandom(seed: number): number {
  const x = Math.sin(seed * 12.9898 + 78.233) * 43758.5453
  return x - Math.floor(x)
}

function pad2(num: number): string {
  return String(num).padStart(2, '0')
}

function buildMockRegistros(): RegistroOperativoConsultaDto[] {
  const registros: RegistroOperativoConsultaDto[] = []
  let idCounter = 1001
  let cigaCounter = 4120
  let oficioCounter = 180

  for (const period of PERIOD_SEEDS) {
    const diasEnMes = new Date(period.anio, period.mes, 0).getDate()

    for (let i = 0; i < period.registrosMes; i += 1) {
      const seed = period.anio * 1000 + period.mes * 53 + i * 17
      const rCat = pseudoRandom(seed + 1)
      const rDay = pseudoRandom(seed + 2)
      const rLoc = pseudoRandom(seed + 3)
      const rAct = pseudoRandom(seed + 4)
      const rVol = pseudoRandom(seed + 5)
      const rCuad = pseudoRandom(seed + 6)

      // Distribución realista de categorías en Nuevo Laredo
      let categoria = 'Recorrido Diario'
      let solicitadoRaw: string =
        SOLICITANTES_RECORRIDO[Math.floor(rLoc * SOLICITANTES_RECORRIDO.length)]
      let numeroOficio: string | null = null

      if (rCat >= 0.5 && rCat < 0.78) {
        categoria = 'CIGA'
        cigaCounter += 1
        numeroOficio = `CIGA-${period.anio}-${cigaCounter}`
        solicitadoRaw = `Reporte Ciudadano ${numeroOficio}`
      } else if (rCat >= 0.78 && rCat < 0.93) {
        categoria = 'OFICIO'
        oficioCounter += 1
        numeroOficio = `SSPP/${pad2(period.mes)}-${oficioCounter}/${period.anio}`
        solicitadoRaw = `Oficio ${numeroOficio}`
      } else if (rCat >= 0.93) {
        categoria = 'Otros'
        solicitadoRaw =
          SOLICITANTES_OTROS[Math.floor(rLoc * SOLICITANTES_OTROS.length)]
      }

      // Espaciar días hábiles dentro del mes para series diarias claras
      const diaBase = Math.max(
        1,
        Math.min(
          diasEnMes,
          Math.floor(((i + 0.35 + rDay * 0.5) / period.registrosMes) * diasEnMes) +
            1,
        ),
      )
      const fecha = `${period.anio}-${pad2(period.mes)}-${pad2(diaBase)}`

      const actividades = [
        ...COMBOS_ACTIVIDADES[Math.floor(rAct * COMBOS_ACTIVIDADES.length)],
      ]
      const tieneBarrido = actividades.includes('BM') || actividades.includes('PB')
      const tieneChapoleo = actividades.includes('CZ')
      const tieneEscombroORama =
        actividades.includes('LE') ||
        actividades.includes('LR') ||
        actividades.includes('LT')

      const ml = tieneBarrido
        ? Math.round((480 + rVol * 1650) * period.factorTemporada)
        : Math.round(120 + rVol * 320)

      const m2 = tieneChapoleo
        ? Math.round((650 + rVol * 2800) * period.factorTemporada)
        : Math.round(rDay * 260)

      const m3Base = tieneEscombroORama ? 7 + rVol * 18 : 3.5 + rVol * 10.5
      const m3 = round2(m3Base * period.factorTemporada)
      const kg = round2(m3 * DEFAULT_KG_PER_M3)

      const noCuadrilla = rCuad > 0.05 ? Math.floor(rCuad * 14) + 1 : null
      const ubicacion =
        UBICACIONES_NLD[Math.floor(rLoc * UBICACIONES_NLD.length)]

      registros.push({
        id: idCounter,
        cargaId: period.cargaId,
        fecha,
        noCuadrilla,
        ubicacion,
        solicitadoRaw,
        numeroOficio,
        categoria,
        actividades,
        ml,
        m2,
        m3,
        kg,
      })

      idCounter += 1
    }
  }

  // Ordenar más recientes primero (igual que sp_listar_registros)
  return registros.sort((a, b) => {
    const cmpFecha = b.fecha.localeCompare(a.fecha)
    return cmpFecha !== 0 ? cmpFecha : b.id - a.id
  })
}

const MOCK_REGISTROS_DATASET: readonly RegistroOperativoConsultaDto[] =
  buildMockRegistros()

function waitAbortable(ms: number, signal?: AbortSignal): Promise<void> {
  return new Promise((resolve, reject) => {
    if (signal?.aborted) {
      reject(new DOMException('Consulta cancelada.', 'AbortError'))
      return
    }

    const onAbort = () => {
      window.clearTimeout(timer)
      reject(new DOMException('Consulta cancelada.', 'AbortError'))
    }

    const timer = window.setTimeout(() => {
      signal?.removeEventListener('abort', onAbort)
      resolve()
    }, ms)

    signal?.addEventListener('abort', onAbort, { once: true })
  })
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

function filtrarRegistros(
  filtro: EstadisticasFiltroQuery,
): RegistroOperativoConsultaDto[] {
  const categoriasPermitidas =
    filtro.categoriaIds && filtro.categoriaIds.length > 0
      ? new Set(filtro.categoriaIds)
      : null

  return MOCK_REGISTROS_DATASET.filter((reg) => {
    if (filtro.fechaInicio && reg.fecha < filtro.fechaInicio) return false
    if (filtro.fechaFin && reg.fecha > filtro.fechaFin) return false

    const [anioStr, mesStr] = reg.fecha.split('-')
    const anioReg = Number(anioStr)
    const mesReg = Number(mesStr)

    if (filtro.anio !== undefined && anioReg !== filtro.anio) return false
    if (filtro.mes !== undefined && mesReg !== filtro.mes) return false

    if (categoriasPermitidas) {
      const catId = CATEGORIA_ID_BY_NAME[reg.categoria] ?? 4
      if (!categoriasPermitidas.has(catId)) return false
    }

    return true
  })
}

function calcularEstadisticas(
  registros: RegistroOperativoConsultaDto[],
): EstadisticasResponse {
  const totales: TotalesAcumuladosDto = {
    totalRegistros: registros.length,
    ml: 0,
    m2: 0,
    m3: 0,
    kg: 0,
  }

  const categoriaMap = new Map<number, EstadisticaCategoriaDto>()
  for (const cat of MOCK_CATEGORIAS) {
    categoriaMap.set(cat.id, {
      categoriaId: cat.id,
      categoria: cat.nombre,
      totalRegistros: 0,
      ml: 0,
      m2: 0,
      m3: 0,
      kg: 0,
    })
  }

  const actividadMap = new Map<string, EstadisticaActividadDto>()
  for (const act of ACTIVIDADES_CATALOGO) {
    actividadMap.set(act.clave, {
      actividadId: act.id,
      clave: act.clave,
      actividad: act.nombre,
      totalRegistros: 0,
      ml: 0,
      m2: 0,
      m3: 0,
      kg: 0,
    })
  }

  const fechaMap = new Map<string, SerieFechaDto>()
  const mesMap = new Map<string, SerieMesDto>()

  for (const reg of registros) {
    totales.ml = round2(totales.ml + reg.ml)
    totales.m2 = round2(totales.m2 + reg.m2)
    totales.m3 = round2(totales.m3 + reg.m3)
    totales.kg = round2(totales.kg + reg.kg)

    const catId = CATEGORIA_ID_BY_NAME[reg.categoria] ?? 4
    const catAcc = categoriaMap.get(catId)
    if (catAcc) {
      catAcc.totalRegistros += 1
      catAcc.ml = round2(catAcc.ml + reg.ml)
      catAcc.m2 = round2(catAcc.m2 + reg.m2)
      catAcc.m3 = round2(catAcc.m3 + reg.m3)
      catAcc.kg = round2(catAcc.kg + reg.kg)
    }

    for (const clave of reg.actividades) {
      const actAcc = actividadMap.get(clave)
      if (actAcc) {
        actAcc.totalRegistros += 1
        actAcc.ml = round2(actAcc.ml + reg.ml)
        actAcc.m2 = round2(actAcc.m2 + reg.m2)
        actAcc.m3 = round2(actAcc.m3 + reg.m3)
        actAcc.kg = round2(actAcc.kg + reg.kg)
      }
    }

    const fechaAcc = fechaMap.get(reg.fecha) ?? {
      fecha: reg.fecha,
      totalRegistros: 0,
      ml: 0,
      m2: 0,
      m3: 0,
      kg: 0,
    }
    fechaAcc.totalRegistros += 1
    fechaAcc.ml = round2(fechaAcc.ml + reg.ml)
    fechaAcc.m2 = round2(fechaAcc.m2 + reg.m2)
    fechaAcc.m3 = round2(fechaAcc.m3 + reg.m3)
    fechaAcc.kg = round2(fechaAcc.kg + reg.kg)
    fechaMap.set(reg.fecha, fechaAcc)

    const [anioStr, mesStr] = reg.fecha.split('-')
    const periodo = `${anioStr}-${mesStr}`
    const mesAcc = mesMap.get(periodo) ?? {
      anio: Number(anioStr),
      mes: Number(mesStr),
      periodo,
      totalRegistros: 0,
      ml: 0,
      m2: 0,
      m3: 0,
      kg: 0,
    }
    mesAcc.totalRegistros += 1
    mesAcc.ml = round2(mesAcc.ml + reg.ml)
    mesAcc.m2 = round2(mesAcc.m2 + reg.m2)
    mesAcc.m3 = round2(mesAcc.m3 + reg.m3)
    mesAcc.kg = round2(mesAcc.kg + reg.kg)
    mesMap.set(periodo, mesAcc)
  }

  const porCategoria = Array.from(categoriaMap.values())
    .filter((item) => item.totalRegistros > 0)
    .sort((a, b) => b.kg - a.kg)

  const porActividad = Array.from(actividadMap.values())
    .filter((item) => item.totalRegistros > 0)
    .sort((a, b) => b.totalRegistros - a.totalRegistros)

  const seriesPorFecha = Array.from(fechaMap.values()).sort((a, b) =>
    a.fecha.localeCompare(b.fecha),
  )

  const seriesPorMes = Array.from(mesMap.values()).sort((a, b) =>
    a.periodo.localeCompare(b.periodo),
  )

  return {
    totales,
    porCategoria,
    porActividad,
    seriesPorFecha,
    seriesPorMes,
  }
}

export interface EstadisticasRequestOptions {
  signal?: AbortSignal
}

/**
 * Servicio de Estadísticas en modo simulación.
 * Mantiene los mismos contratos DTO y validaciones que `EstadisticasController.cs`
 * para migrar a llamadas HTTP reales sin alterar vistas ni controladores.
 */
export const estadisticasService = {
  async obtenerCategorias(
    options?: EstadisticasRequestOptions,
  ): Promise<CategoriaCatalogoDto[]> {
    await waitAbortable(160, options?.signal)
    return MOCK_CATEGORIAS.map((cat) => ({ ...cat }))
  },

  async obtenerEstadisticas(
    filtro: EstadisticasFiltroQuery = {},
    options?: EstadisticasRequestOptions,
  ): Promise<EstadisticasResponse> {
    validarFiltro(filtro)
    await waitAbortable(260, options?.signal)
    const filtrados = filtrarRegistros(filtro)
    return calcularEstadisticas(filtrados)
  },

  async listarRegistros(
    filtro: EstadisticasFiltroQuery = {},
    limite = 25,
    offset = 0,
    options?: EstadisticasRequestOptions,
  ): Promise<RegistroOperativoConsultaDto[]> {
    validarFiltro(filtro)
    await waitAbortable(200, options?.signal)
    const filtrados = filtrarRegistros(filtro)
    const safeOffset = Math.max(0, offset)
    const safeLimite = Math.max(1, Math.min(200, limite))
    return filtrados.slice(safeOffset, safeOffset + safeLimite)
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

    await waitAbortable(160, options?.signal)

    const base = filtrarRegistros({
      fechaInicio: busqueda.fechaInicio,
      fechaFin: busqueda.fechaFin,
      categoriaIds: busqueda.categoriaIds,
    })

    const textoNorm = busqueda.texto?.trim().toLowerCase() ?? ''

    const coincidencias = base.filter((reg) => {
      if (
        busqueda.noCuadrilla !== undefined &&
        reg.noCuadrilla !== busqueda.noCuadrilla
      ) {
        return false
      }

      if (textoNorm) {
        const matchesUbicacion = reg.ubicacion.toLowerCase().includes(textoNorm)
        const matchesSolicitado = reg.solicitadoRaw
          .toLowerCase()
          .includes(textoNorm)
        const matchesOficio =
          reg.numeroOficio?.toLowerCase().includes(textoNorm) ?? false
        const matchesCategoria = reg.categoria.toLowerCase().includes(textoNorm)
        const matchesAccion = reg.actividades.some((a) =>
          a.toLowerCase().includes(textoNorm),
        )
        const matchesCuadrilla =
          reg.noCuadrilla !== null &&
          String(reg.noCuadrilla) === textoNorm
        const matchesId = String(reg.id) === textoNorm

        if (
          !matchesUbicacion &&
          !matchesSolicitado &&
          !matchesOficio &&
          !matchesCategoria &&
          !matchesAccion &&
          !matchesCuadrilla &&
          !matchesId
        ) {
          return false
        }
      }

      return true
    })

    const totales: TotalesAcumuladosDto = {
      totalRegistros: coincidencias.length,
      ml: 0,
      m2: 0,
      m3: 0,
      kg: 0,
    }

    for (const reg of coincidencias) {
      totales.ml = round2(totales.ml + reg.ml)
      totales.m2 = round2(totales.m2 + reg.m2)
      totales.m3 = round2(totales.m3 + reg.m3)
      totales.kg = round2(totales.kg + reg.kg)
    }

    const safeOffset = Math.max(0, offset)
    const safeLimite = Math.max(1, Math.min(200, limite))

    return {
      items: coincidencias.slice(safeOffset, safeOffset + safeLimite),
      total: coincidencias.length,
      totales,
    }
  },
}
