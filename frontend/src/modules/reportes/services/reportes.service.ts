import {
  API_BASE_URL,
  API_ENDPOINTS,
  DEFAULT_KG_PER_M3,
} from '../../core/config/api.config'
import {
  calcularKgDesdeM3,
  type CargaMensualDto,
  type ConfirmarReporteRequest,
  type ConfirmarReporteResponse,
  type PrevisualizarReporteResponse,
  type ProcessingStepInfo,
  type RegistroPrevisualizacionDto,
} from '../models/reporte.model'

export const REPORTES_PREVIEW_ENDPOINT = `${API_BASE_URL}${API_ENDPOINTS.REPORTES.PREVISUALIZAR}`
export const REPORTES_CONFIRM_ENDPOINT = `${API_BASE_URL}${API_ENDPOINTS.REPORTES.CONFIRMAR}`
export const REPORTES_CARGAS_ENDPOINT = `${API_BASE_URL}${API_ENDPOINTS.REPORTES.CARGAS}`

export const INITIAL_MOCK_CARGAS: readonly CargaMensualDto[] = [
  {
    id: 102,
    mes: 9,
    anio: 2026,
    nombreArchivo: 'Reporte_Mensual_Septiembre_2026.xlsx',
    usuarioId: 3,
    fechaCarga: '2026-10-02T14:22:00Z',
    totalRegistros: 418,
  },
  {
    id: 101,
    mes: 8,
    anio: 2026,
    nombreArchivo: 'Reporte_Mensual_Agosto_2026.xlsx',
    usuarioId: 3,
    fechaCarga: '2026-09-01T16:05:00Z',
    totalRegistros: 394,
  },
] as const

interface UploadSimulationOptions {
  signal?: AbortSignal
  onProgress?: (info: ProcessingStepInfo) => void
}

function waitAbortable(ms: number, signal?: AbortSignal): Promise<void> {
  return new Promise((resolve, reject) => {
    if (signal?.aborted) {
      reject(new DOMException('Proceso cancelado por el usuario.', 'AbortError'))
      return
    }

    const onAbort = () => {
      window.clearTimeout(timer)
      reject(new DOMException('Proceso cancelado por el usuario.', 'AbortError'))
    }

    const timer = window.setTimeout(() => {
      signal?.removeEventListener('abort', onAbort)
      resolve()
    }, ms)

    signal?.addEventListener('abort', onAbort, { once: true })
  })
}

function createRow(
  id: string,
  hoja: string,
  fecha: string,
  noCuadrilla: number | null,
  ubicacion: string,
  actividades: string[],
  solicitadoRaw: string,
  numeroOficio: string | null,
  categoria: string,
  ml: number,
  m2: number,
  m3: number,
): RegistroPrevisualizacionDto {
  return {
    idTemporal: id,
    hoja,
    fecha,
    noCuadrilla,
    ubicacion,
    actividades,
    solicitadoRaw,
    numeroOficio,
    categoria,
    ml,
    m2,
    m3,
    kg: calcularKgDesdeM3(m3, DEFAULT_KG_PER_M3),
  }
}

function buildMockPreview(fileName: string): PrevisualizarReporteResponse {
  const registros: RegistroPrevisualizacionDto[] = [
    createRow(
      'row-1-01',
      '1',
      '2026-10-01',
      1,
      'Río Pánuco, 15 de Septiembre y Morelia',
      ['BM', 'CZ', 'PB', 'LB', 'LR'],
      'Lic. Patricio Cantú Benavidez',
      null,
      'Recorrido Diario',
      1400,
      0,
      12,
    ),
    createRow(
      'row-1-02',
      '1',
      '2026-10-01',
      2,
      'Paseo Colón, Av. César López de Lara y Calle Hidalgo',
      ['BM', 'CZ', 'PB', 'LB'],
      'Lic. Patricio Cantú Benavidez',
      null,
      'Recorrido Diario',
      3200,
      0,
      14,
    ),
    createRow(
      'row-1-03',
      '1',
      '2026-10-01',
      3,
      'Chihuahua, Degollado y Nicolás Bravo',
      ['BM', 'CZ', 'PB', 'LB'],
      'Lic. Patricio Cantú Benavidez',
      null,
      'Recorrido Diario',
      6000,
      0,
      14,
    ),
    createRow(
      'row-1-04',
      '1',
      '2026-10-01',
      4,
      'Feria EXPO',
      ['PB', 'LB'],
      'Lic. Patricio Cantú Benavidez',
      null,
      'Recorrido Diario',
      0,
      10000,
      28,
    ),
    createRow(
      'row-1-05',
      '1',
      '2026-10-01',
      5,
      '15 de Junio Casetas, Blvd. Colosio y Campo #1 Beisbol',
      ['PB', 'LB'],
      'Lic. Patricio Cantú Benavidez',
      null,
      'Recorrido Diario',
      11300,
      0,
      14,
    ),
    createRow(
      'row-1-06',
      '1',
      '2026-10-01',
      6,
      'Río Papaloapan y Río Bravo #72',
      ['BM', 'LB'],
      'CIGA: 519604',
      '519604',
      'CIGA',
      0,
      1,
      1,
    ),
    createRow(
      'row-1-07',
      '1',
      '2026-10-01',
      7,
      'Priv. 5 de Febrero #6151',
      ['BM', 'PB', 'LB', 'LE', 'LR'],
      'Lic. Patricio Cantú Benavidez',
      null,
      'Recorrido Diario',
      0,
      16,
      2,
    ),
    createRow(
      'row-1-08',
      '1',
      '2026-10-01',
      8,
      'Arteaga #5813',
      ['BM', 'PB', 'LB'],
      'CIGA: 519687',
      '519687',
      'CIGA',
      0,
      18,
      3,
    ),
    createRow(
      'row-1-09',
      '1',
      '2026-10-01',
      9,
      'Río Tejón y Río Jacal',
      ['BM', 'CZ', 'PB', 'LB'],
      'CIGA: STTGI2',
      'STTGI2',
      'CIGA',
      100,
      0,
      6,
    ),
    createRow(
      'row-1-10',
      '1',
      '2026-10-01',
      10,
      'Pino Suárez, Macario Zamora y Doctor Mier',
      ['Animal Muerto'],
      'Lic. Patricio Cantú Benavidez',
      null,
      'Recorrido Diario',
      0,
      1,
      1,
    ),
    createRow(
      'row-2-01',
      '2',
      '2026-10-02',
      1,
      'Constitución #1742',
      ['BM', 'CZ', 'PB', 'LB', 'LR'],
      'CIGA: 519771',
      '519771',
      'CIGA',
      200,
      0,
      6,
    ),
    createRow(
      'row-2-02',
      '2',
      '2026-10-02',
      2,
      'EXPOMEX',
      ['PB', 'LB'],
      'Lic. Patricio Cantú Benavidez',
      null,
      'Recorrido Diario',
      0,
      10000,
      25,
    ),
    createRow(
      'row-2-03',
      '2',
      '2026-10-02',
      3,
      'Macario Zamora y Lomas de Padierna',
      ['PB', 'LB'],
      'CIGA: 519223',
      '519223',
      'CIGA',
      500,
      0,
      30,
    ),
    createRow(
      'row-2-04',
      '2',
      '2026-10-02',
      4,
      'Fca. Alma Ibarra y Ferrocarril',
      ['PB', 'LB'],
      'Lic. Patricio Cantú Benavidez',
      null,
      'Recorrido Diario',
      1000,
      0,
      44,
    ),
    createRow(
      'row-2-05',
      '2',
      '2026-10-02',
      5,
      'Av. Reforma y Lago de Chapala',
      ['BM', 'CZ', 'PB', 'LB'],
      'Oficio: OP-16308/2026',
      'OP-16308/2026',
      'OFICIO',
      3800,
      0,
      8,
    ),
    createRow(
      'row-3-01',
      '3',
      '2026-10-03',
      11,
      'Maclovio Herrera, Nuño Bocanegra y Simón Bolívar',
      ['BM', 'CZ', 'PB', 'LB', 'LR'],
      'Lic. Patricio Cantú Benavidez',
      null,
      'Recorrido Diario',
      100,
      0,
      12,
    ),
    createRow(
      'row-3-02',
      '3',
      '2026-10-03',
      12,
      'Privada Tuxtla, Iturbide y Ocampo',
      ['BM', 'CZ', 'PB', 'LB', 'LR'],
      'Lic. Patricio Cantú Benavidez',
      null,
      'Recorrido Diario',
      100,
      0,
      12,
    ),
    createRow(
      'row-3-03',
      '3',
      '2026-10-03',
      13,
      'Arteaga #8055, D. Carreón y J. Guajardo',
      ['BM', 'CZ', 'PB', 'LB'],
      'CIGA: 519476',
      '519476',
      'CIGA',
      100,
      0,
      28,
    ),
    createRow(
      'row-3-04',
      '3',
      '2026-10-03',
      null,
      'Xicoténcatl, Lauro del Villar y Padilla',
      ['BM', 'CZ', 'PB', 'LB', 'LE'],
      'Oficio: SSPP-0412/2026',
      'SSPP-0412/2026',
      'OFICIO',
      200,
      0,
      2,
    ),
  ]

  return {
    nombreArchivo: fileName,
    mes: 10,
    anio: 2026,
    totalHojasLeidas: 3,
    totalRegistros: registros.length,
    factorKgPorM3: Math.round(DEFAULT_KG_PER_M3 * 10000) / 10000,
    advertencias: [
      "Hoja 'Mensual' omitida automáticamente: no corresponde a un día del mes (1–31).",
      '1 registro en Día 3 no tenía número de cuadrilla asignado; puedes revisarlo antes de confirmar.',
    ],
    registros,
  }
}

export const reportesService = {
  async previsualizarExcel(
    file: File,
    options: UploadSimulationOptions = {},
  ): Promise<PrevisualizarReporteResponse> {
    const extension = file.name.split('.').pop()?.toLowerCase() ?? ''
    if (extension !== 'xlsx' && extension !== 'xls') {
      throw new Error('Formato no soportado. Selecciona un archivo .xlsx o .xls.')
    }

    if (file.size === 0) {
      throw new Error('El archivo seleccionado está vacío.')
    }

    const steps: readonly { delayMs: number; info: ProcessingStepInfo }[] = [
      {
        delayMs: 850,
        info: {
          progress: 20,
          stageLabel: 'Enviando archivo al servidor',
          detail: `Transfiriendo ${file.name} sin lectura local...`,
        },
      },
      {
        delayMs: 1200,
        info: {
          progress: 48,
          stageLabel: 'Servidor procesando el archivo Excel',
          detail: 'Esperando a que el backend extraiga las hojas y registros...',
        },
      },
      {
        delayMs: 1250,
        info: {
          progress: 78,
          stageLabel: 'Recibiendo respuesta del servidor',
          detail: 'Obteniendo la tabla en formato JSON lista para revisar...',
        },
      },
      {
        delayMs: 800,
        info: {
          progress: 96,
          stageLabel: 'Mostrando tabla editable',
          detail: 'Renderizando registros recibidos por día...',
        },
      },
    ]

    for (const step of steps) {
      options.onProgress?.(step.info)
      await waitAbortable(step.delayMs, options.signal)
    }

    options.onProgress?.({
      progress: 100,
      stageLabel: 'Procesamiento completado',
      detail: 'Tabla lista para revisión y edición.',
    })

    return buildMockPreview(file.name)
  },

  async confirmarCarga(
    request: ConfirmarReporteRequest,
    signal?: AbortSignal,
  ): Promise<ConfirmarReporteResponse> {
    await waitAbortable(900, signal)

    const totalKgCalculado = request.registros.reduce(
      (acc, row) => acc + calcularKgDesdeM3(row.m3, DEFAULT_KG_PER_M3),
      0,
    )

    return {
      cargaId: Math.floor(103 + Math.random() * 900),
      mes: request.mes ?? new Date().getMonth() + 1,
      anio: request.anio ?? new Date().getFullYear(),
      nombreArchivo: request.nombreArchivo,
      totalRegistrosGuardados: request.registros.length,
      totalKgCalculado: Math.round(totalKgCalculado * 100) / 100,
    }
  },
}
