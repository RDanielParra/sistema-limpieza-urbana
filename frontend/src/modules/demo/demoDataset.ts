import { USER_ROLES, type Usuario } from '../auth/models/auth.model'
import type { CargaMensualAdminDto } from '../cargas/models/carga.model'
import { DEFAULT_KG_PER_M3 } from '../core/config/api.config'
import type {
  CategoriaCatalogoDto,
  RegistroOperativoConsultaDto,
} from '../estadisticas/models/estadisticas.model'
import {
  calcularKgDesdeM3,
  type PrevisualizarReporteResponse,
  type RegistroPrevisualizacionDto,
} from '../reportes/models/reporte.model'

export const DEMO_CATEGORIAS_CATALOGO: readonly CategoriaCatalogoDto[] = [
  {
    id: 1,
    nombre: 'Recorrido Diario',
    descripcion: 'Rutas programadas de barrido y limpieza en vialidades principales',
  },
  {
    id: 2,
    nombre: 'CIGA',
    descripcion: 'Atención a reportes ciudadanos ingresados por centro de atención',
  },
  {
    id: 3,
    nombre: 'OFICIO',
    descripcion: 'Solicitudes formales turnadas mediante oficio interno o ciudadano',
  },
  {
    id: 4,
    nombre: 'Escuelas',
    descripcion: 'Limpieza de perímetros, patios y accesos en planteles educativos',
  },
  {
    id: 5,
    nombre: 'Panteones',
    descripcion: 'Mantenimiento y deshierbe en panteones municipales',
  },
  {
    id: 6,
    nombre: 'Puentes',
    descripcion: 'Barrido, lavado de muros y retiro de residuos en puentes vehiculares y peatonales',
  },
  {
    id: 7,
    nombre: 'Feria / Expomex',
    descripcion: 'Operativos especiales en recinto ferial y eventos masivos',
  },
  {
    id: 8,
    nombre: 'Descacharrizacion',
    descripcion: 'Jornadas comunitarias de retiro de cacharros y residuos voluminosos',
  },
  {
    id: 9,
    nombre: 'Otros',
    descripcion: 'Apoyos extraordinarios y operativos interdepartamentales',
  },
] as const

export const DEMO_INITIAL_USUARIOS: readonly Usuario[] = [
  {
    id: 901,
    username: 'admin.demo',
    nombreCompleto: 'Carlos Mendoza Rivera',
    rol: USER_ROLES.DESARROLLADOR,
    activo: true,
  },
  {
    id: 902,
    username: 'coord.demo',
    nombreCompleto: 'Laura Torres Salgado',
    rol: USER_ROLES.COORDINADOR,
    activo: true,
  },
  {
    id: 903,
    username: 'captura.demo',
    nombreCompleto: 'Miguel Ángel Ruiz',
    rol: USER_ROLES.CAPTURADOR,
    activo: true,
  },
  {
    id: 904,
    username: 'captura.sur',
    nombreCompleto: 'Sofía Navarro Gómez',
    rol: USER_ROLES.CAPTURADOR,
    activo: true,
  },
  {
    id: 905,
    username: 'consulta.inv',
    nombreCompleto: 'Roberto Castro Díaz',
    rol: USER_ROLES.COORDINADOR,
    activo: false,
  },
] as const

const MONTH_FILE_NAMES: Record<number, string> = {
  1: 'Enero',
  2: 'Febrero',
  3: 'Marzo',
  4: 'Abril',
  5: 'Mayo',
  6: 'Junio',
  7: 'Julio',
  8: 'Agosto',
  9: 'Septiembre',
  10: 'Octubre',
  11: 'Noviembre',
  12: 'Diciembre',
}

const LOCATIONS_BY_CATEGORY: Record<string, readonly string[]> = {
  'Recorrido Diario': [
    'Av. Tecnológico entre Blvd. Central y Calle Roble',
    'Blvd. Paseo de la Reforma Norte Tramo I',
    'Calz. Independencia Sur y Av. Universidad',
    'Periférico Norte lateral Col. Jardines del Norte',
    'Av. de los Insurgentes Esq. Cedros',
    'Blvd. Las Torres de Av. Nogales a Circuito Oriente',
    'Camellón Central Av. Libertad Sector Poniente',
    'Circuito Metropolitano frente a Parque Lineal Río Claro',
  ],
  CIGA: [
    'Col. Villas del Sol, Calle Girasol #418',
    'Col. Lomas de San Mateo, Privada Encino #204',
    'Col. Praderas del Sur, Av. Palma Real y Sauce',
    'Col. Vista Hermosa, Calle Jazmín esq. Magnolia',
    'Col. Mirador Oriente, Andador Los Pinos #112',
    'Col. Rinconada Central, Calle Morelos #520',
  ],
  OFICIO: [
    'Centro Comunitario Valle Dorado',
    'Unidad Deportiva Bosques del Poniente',
    'Biblioteca Municipal Zona Norte',
    'Mercado Municipal Las Palmas',
    'Plaza Cívica Col. Jardines del Norte',
    'Estación de Bomberos Subestación Sur',
  ],
  Escuelas: [
    'Esc. Prim. Benito Juárez · Col. Jardines del Norte',
    'Esc. Sec. Técnica #14 · Col. Villas del Sol',
    'Jardín de Niños Gabriela Mistral · Col. Las Palmas',
    'Preparatoria Municipal Norte · Av. Universidad',
    'Esc. Prim. Vicente Guerrero · Col. Praderas del Sur',
  ],
  Panteones: [
    'Panteón Municipal Norte · Sección A y Pasillos',
    'Panteón Jardines del Recuerdo · Acceso Principal',
    'Panteón Municipal Sur · Perímetro Poniente',
  ],
  Puentes: [
    'Puente Vehicular Las Torres · Cuerpos Norte y Sur',
    'Puente Peatonal Av. Universidad',
    'Paso a Desnivel Calz. Independencia',
    'Puente Vehicular Periférico Oriente',
  ],
  'Feria / Expomex': [
    'Recinto Ferial Metropolitano · Explanada Central',
    'Estacionamiento Norte Recinto Ferial',
    'Andador Gastronómico y Accesos Feria Municipal',
  ],
  Descacharrizacion: [
    'Jornada Descacharrización · Col. Praderas del Sur',
    'Jornada Descacharrización · Col. Mirador Oriente',
    'Jornada Descacharrización · Col. Lomas de San Mateo',
    'Jornada Descacharrización · Col. Bosques del Poniente',
    'Jornada Descacharrización · Col. Valle Dorado',
  ],
  Otros: [
    'Operativo Especial · Parque Lineal Río Claro',
    'Limpieza preventiva de drenaje pluvial Zona Sur',
    'Apoyo interdepartamental · Plaza de la Cultura',
  ],
}

const ACTIVITIES_BY_CATEGORY: Record<string, readonly (readonly string[])[]> = {
  'Recorrido Diario': [
    ['BM', 'PB'],
    ['BM', 'LT'],
    ['BM', 'CZ', 'PB'],
    ['BM', 'LB'],
  ],
  CIGA: [
    ['LB', 'LR'],
    ['CZ', 'LB'],
    ['LE', 'LB'],
    ['BM', 'PB', 'LB'],
  ],
  OFICIO: [
    ['CZ', 'LR'],
    ['BM', 'CZ', 'LB'],
    ['LA', 'LR'],
    ['LE', 'LT'],
  ],
  Escuelas: [
    ['CZ', 'PB'],
    ['BM', 'CZ', 'LR'],
    ['CZ', 'LB'],
  ],
  Panteones: [
    ['CZ', 'LR', 'LB'],
    ['CZ', 'PB'],
    ['LA', 'LR'],
  ],
  Puentes: [
    ['BM', 'LM'],
    ['LM', 'PB'],
    ['BM', 'LM', 'LT'],
  ],
  'Feria / Expomex': [
    ['BM', 'PB', 'LB'],
    ['PB', 'LB'],
    ['BM', 'LM', 'LB'],
  ],
  Descacharrizacion: [
    ['LB', 'LE'],
    ['LB', 'LR', 'LE'],
    ['LB'],
  ],
  Otros: [
    ['BM', 'LB'],
    ['CZ', 'LE'],
    ['LA', 'LR'],
  ],
}

function createMulberry32(seed: number): () => number {
  let state = seed >>> 0
  return () => {
    state = (state + 0x6d2b79f5) >>> 0
    let t = Math.imul(state ^ (state >>> 15), 1 | state)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

function round2(n: number): number {
  return Math.round(n * 100) / 100
}

function pick<T>(rand: () => number, items: readonly T[]): T {
  return items[Math.floor(rand() * items.length)] ?? items[0]
}

function buildCategoryPoolForMonth(mes: number): readonly string[] {
  const base: string[] = [
    'Recorrido Diario',
    'Recorrido Diario',
    'Recorrido Diario',
    'Recorrido Diario',
    'Recorrido Diario',
    'CIGA',
    'CIGA',
    'CIGA',
    'CIGA',
    'OFICIO',
    'OFICIO',
    'OFICIO',
    'Escuelas',
    'Escuelas',
    'Puentes',
    'Puentes',
    'Descacharrizacion',
    'Descacharrizacion',
    'Otros',
  ]

  if (mes === 1 || mes === 8 || mes === 9) {
    base.push('Escuelas', 'Escuelas')
  }
  if (mes === 10 || mes === 11 || mes === 5) {
    base.push('Panteones', 'Panteones', 'Panteones')
  } else {
    base.push('Panteones')
  }
  if (mes === 9 || mes === 10) {
    base.push('Feria / Expomex', 'Feria / Expomex', 'Feria / Expomex')
  } else if (mes === 3 || mes === 7) {
    base.push('Feria / Expomex')
  }
  if (mes >= 4 && mes <= 8) {
    base.push('Descacharrizacion', 'Descacharrizacion')
  }

  return base
}

export interface DemoSeedData {
  usuarios: Usuario[]
  cargas: CargaMensualAdminDto[]
  registros: RegistroOperativoConsultaDto[]
  nextUserId: number
  nextCargaId: number
  nextRegistroId: number
}

export function createDemoSeedData(): DemoSeedData {
  const rand = createMulberry32(20260415)
  const usuarios: Usuario[] = DEMO_INITIAL_USUARIOS.map((u) => ({ ...u }))
  const cargas: CargaMensualAdminDto[] = []
  const registros: RegistroOperativoConsultaDto[] = []

  const periods: readonly { anio: number; mes: number }[] = [
    { anio: 2025, mes: 1 },
    { anio: 2025, mes: 2 },
    { anio: 2025, mes: 3 },
    { anio: 2025, mes: 4 },
    { anio: 2025, mes: 5 },
    { anio: 2025, mes: 6 },
    { anio: 2025, mes: 7 },
    { anio: 2025, mes: 8 },
    { anio: 2025, mes: 9 },
    { anio: 2025, mes: 10 },
    { anio: 2025, mes: 11 },
    { anio: 2025, mes: 12 },
    { anio: 2026, mes: 1 },
    { anio: 2026, mes: 2 },
    { anio: 2026, mes: 3 },
  ]

  let nextCargaId = 101
  let nextRegistroId = 1001
  let folioCounter = 120

  for (const period of periods) {
    const cargaId = nextCargaId++
    const monthName = MONTH_FILE_NAMES[period.mes] ?? `Mes_${period.mes}`
    const daysInMonth = new Date(period.anio, period.mes, 0).getDate()
    const pool = buildCategoryPoolForMonth(period.mes)
    const growthMultiplier = period.anio === 2026 ? 1.12 : 1.0
    const recordsCount = Math.round((32 + rand() * 10) * growthMultiplier)
    const uploader = period.mes % 2 === 0 ? usuarios[3] : usuarios[2]

    let totalMl = 0
    let totalM2 = 0
    let totalM3 = 0
    let totalKg = 0

    for (let i = 0; i < recordsCount; i++) {
      const categoria = pick(rand, pool)
      const ubicacion = pick(rand, LOCATIONS_BY_CATEGORY[categoria])
      const actividades = [...pick(rand, ACTIVITIES_BY_CATEGORY[categoria])]

      // Distribuye los registros en días hábiles del mes
      let day = 1 + Math.floor((i / recordsCount) * daysInMonth)
      day = Math.min(daysInMonth, Math.max(1, day))
      const dateObj = new Date(period.anio, period.mes - 1, day)
      if (dateObj.getDay() === 0) {
        day = day > 1 ? day - 1 : 2
      }
      const fecha = `${period.anio}-${String(period.mes).padStart(2, '0')}-${String(day).padStart(2, '0')}`
      const noCuadrilla = 1 + Math.floor(rand() * 12)

      let solicitadoRaw = 'Recorrido programado'
      let numeroOficio: string | null = null
      if (categoria === 'CIGA') {
        folioCounter += 1
        numeroOficio = `CIGA-${period.anio}-${String(folioCounter).padStart(4, '0')}`
        solicitadoRaw = `Reporte ${numeroOficio}`
      } else if (categoria === 'OFICIO') {
        folioCounter += 1
        numeroOficio = `OF-DLU-${String(folioCounter).padStart(3, '0')}/${period.anio}`
        solicitadoRaw = `Oficio ${numeroOficio}`
      } else if (categoria === 'Escuelas') {
        solicitadoRaw = 'Dirección del plantel educativo'
      } else if (categoria === 'Panteones') {
        solicitadoRaw = 'Programa de mantenimiento a panteones'
      } else if (categoria === 'Puentes') {
        solicitadoRaw = 'Operativo conservación de puentes'
      } else if (categoria === 'Feria / Expomex') {
        solicitadoRaw = 'Coordinación de eventos y recinto ferial'
      } else if (categoria === 'Descacharrizacion') {
        solicitadoRaw = 'Campaña municipal de descacharrización'
      } else if (categoria === 'Otros') {
        solicitadoRaw = 'Operativo extraordinario de apoyo'
      }

      const hasBM = actividades.includes('BM') || actividades.includes('LM')
      const hasCZ = actividades.includes('CZ')
      const isHeavyVolume =
        categoria === 'Descacharrizacion' ||
        actividades.includes('LE') ||
        actividades.includes('LA')

      const ml = hasBM ? Math.round((140 + rand() * 520) * growthMultiplier) : Math.round(rand() * 90)
      const m2 = hasCZ ? Math.round((280 + rand() * 1150) * growthMultiplier) : Math.round(rand() * 140)
      const m3Base = isHeavyVolume
        ? 5.5 + rand() * 11.5
        : 1.8 + rand() * 6.4
      const m3 = round2(m3Base * growthMultiplier)
      const kg = calcularKgDesdeM3(m3, DEFAULT_KG_PER_M3)

      totalMl = round2(totalMl + ml)
      totalM2 = round2(totalM2 + m2)
      totalM3 = round2(totalM3 + m3)
      totalKg = round2(totalKg + kg)

      registros.push({
        id: nextRegistroId++,
        cargaId,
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
    }

    const uploadDay = Math.min(28, daysInMonth)
    const uploadIso = new Date(
      period.anio,
      period.mes,
      Math.min(3, uploadDay),
      10,
      15 + (period.mes % 4) * 10,
    ).toISOString()

    cargas.push({
      id: cargaId,
      mes: period.mes,
      anio: period.anio,
      nombreArchivo: `Reporte_Mensual_${monthName}_${period.anio}_Demo.xlsx`,
      usuarioId: uploader.id,
      usuarioNombre: uploader.nombreCompleto,
      fechaCarga: uploadIso,
      totalRegistros: recordsCount,
      totalMl,
      totalM2,
      totalM3,
      totalKg,
    })
  }

  return {
    usuarios,
    cargas,
    registros,
    nextUserId: 910,
    nextCargaId,
    nextRegistroId,
  }
}

export function createDemoPreviewReport(
  fileName: string,
): PrevisualizarReporteResponse {
  const sampleRows: Omit<RegistroPrevisualizacionDto, 'idTemporal' | 'kg'>[] = [
    {
      hoja: '01',
      fecha: '2026-04-01',
      noCuadrilla: 1,
      ubicacion: 'Av. Tecnológico entre Blvd. Central y Calle Roble',
      actividades: ['BM', 'PB'],
      solicitadoRaw: 'Recorrido programado',
      numeroOficio: null,
      categoria: 'Recorrido Diario',
      ml: 460,
      m2: 120,
      m3: 4.5,
    },
    {
      hoja: '01',
      fecha: '2026-04-01',
      noCuadrilla: 3,
      ubicacion: 'Col. Villas del Sol, Calle Girasol #418',
      actividades: ['LB', 'LR'],
      solicitadoRaw: 'Reporte CIGA-2026-0891',
      numeroOficio: 'CIGA-2026-0891',
      categoria: 'CIGA',
      ml: 80,
      m2: 240,
      m3: 6.2,
    },
    {
      hoja: '01',
      fecha: '2026-04-01',
      noCuadrilla: 5,
      ubicacion: 'Esc. Prim. Benito Juárez · Col. Jardines del Norte',
      actividades: ['CZ', 'PB', 'LR'],
      solicitadoRaw: 'Dirección del plantel educativo',
      numeroOficio: null,
      categoria: 'Escuelas',
      ml: 120,
      m2: 890,
      m3: 5.0,
    },
    {
      hoja: '02',
      fecha: '2026-04-02',
      noCuadrilla: 2,
      ubicacion: 'Puente Vehicular Las Torres · Cuerpos Norte y Sur',
      actividades: ['BM', 'LM'],
      solicitadoRaw: 'Operativo conservación de puentes',
      numeroOficio: null,
      categoria: 'Puentes',
      ml: 540,
      m2: 0,
      m3: 3.4,
    },
    {
      hoja: '02',
      fecha: '2026-04-02',
      noCuadrilla: 7,
      ubicacion: 'Jornada Descacharrización · Col. Praderas del Sur',
      actividades: ['LB', 'LE'],
      solicitadoRaw: 'Campaña municipal de descacharrización',
      numeroOficio: null,
      categoria: 'Descacharrizacion',
      ml: 0,
      m2: 0,
      m3: 14.5,
    },
    {
      hoja: '02',
      fecha: '2026-04-02',
      noCuadrilla: 4,
      ubicacion: 'Unidad Deportiva Bosques del Poniente',
      actividades: ['CZ', 'LA', 'LR'],
      solicitadoRaw: 'Oficio OF-DLU-412/2026',
      numeroOficio: 'OF-DLU-412/2026',
      categoria: 'OFICIO',
      ml: 160,
      m2: 1120,
      m3: 8.8,
    },
    {
      hoja: '03',
      fecha: '2026-04-03',
      noCuadrilla: 6,
      ubicacion: 'Panteón Municipal Norte · Sección A y Pasillos',
      actividades: ['CZ', 'LR', 'LB'],
      solicitadoRaw: 'Programa de mantenimiento a panteones',
      numeroOficio: null,
      categoria: 'Panteones',
      ml: 90,
      m2: 1350,
      m3: 7.6,
    },
    {
      hoja: '03',
      fecha: '2026-04-03',
      noCuadrilla: 8,
      ubicacion: 'Recinto Ferial Metropolitano · Explanada Central',
      actividades: ['BM', 'PB', 'LB'],
      solicitadoRaw: 'Coordinación de eventos y recinto ferial',
      numeroOficio: null,
      categoria: 'Feria / Expomex',
      ml: 380,
      m2: 420,
      m3: 6.5,
    },
    {
      hoja: '03',
      fecha: '2026-04-03',
      noCuadrilla: 9,
      ubicacion: 'Blvd. Paseo de la Reforma Norte Tramo I',
      actividades: ['BM', 'LT'],
      solicitadoRaw: 'Recorrido programado',
      numeroOficio: null,
      categoria: 'Recorrido Diario',
      ml: 620,
      m2: 80,
      m3: 5.4,
    },
    {
      hoja: '04',
      fecha: '2026-04-04',
      noCuadrilla: 10,
      ubicacion: 'Col. Mirador Oriente, Andador Los Pinos #112',
      actividades: ['LE', 'LB'],
      solicitadoRaw: 'Reporte CIGA-2026-0899',
      numeroOficio: 'CIGA-2026-0899',
      categoria: 'CIGA',
      ml: 45,
      m2: 160,
      m3: 9.2,
    },
    {
      hoja: '04',
      fecha: '2026-04-04',
      noCuadrilla: 11,
      ubicacion: 'Jornada Descacharrización · Col. Lomas de San Mateo',
      actividades: ['LB', 'LR', 'LE'],
      solicitadoRaw: 'Campaña municipal de descacharrización',
      numeroOficio: null,
      categoria: 'Descacharrizacion',
      ml: 0,
      m2: 0,
      m3: 16.0,
    },
    {
      hoja: '04',
      fecha: '2026-04-04',
      noCuadrilla: 12,
      ubicacion: 'Parque Lineal Río Claro · Operativo Preventivo',
      actividades: ['BM', 'CZ', 'LB'],
      solicitadoRaw: 'Operativo extraordinario de apoyo',
      numeroOficio: null,
      categoria: 'Otros',
      ml: 310,
      m2: 680,
      m3: 5.8,
    },
  ]

  const registros: RegistroPrevisualizacionDto[] = sampleRows.map((row, idx) => ({
    ...row,
    idTemporal: `demo-row-${idx + 1}`,
    kg: calcularKgDesdeM3(row.m3, DEFAULT_KG_PER_M3),
  }))

  return {
    nombreArchivo: fileName || 'Reporte_Demo_Abril_2026.xlsx',
    mes: 4,
    anio: 2026,
    totalHojasLeidas: 4,
    totalRegistros: registros.length,
    factorKgPorM3: DEFAULT_KG_PER_M3,
    advertencias: [
      'Entorno Demo: los datos de esta vista previa son ficticios y puedes editarlos libremente antes de guardar.',
      'Al confirmar la carga, las estadísticas y el historial mensual del entorno demo se actualizarán al instante.',
    ],
    registros,
  }
}
