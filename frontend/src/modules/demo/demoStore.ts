import {
  USER_ROLES,
  type AuthSession,
  type LoginCredentials,
  type UserRole,
  type Usuario,
} from '../auth/models/auth.model'
import type {
  CargaMensualAdminDto,
  EliminarCargaResponse,
  SolicitudEliminacionCargaDto,
} from '../cargas/models/carga.model'
import { API_ENDPOINTS, DEFAULT_KG_PER_M3 } from '../core/config/api.config'
import {
  HttpError,
  registerDemoHttpHandlers,
  type HttpBlobResponse,
  type HttpQueryParams,
  type HttpRequestOptions,
} from '../core/services/http.client'
import {
  ACTIVIDADES_CATALOGO,
  type EstadisticaActividadDto,
  type EstadisticaCategoriaDto,
  type EstadisticasFiltroQuery,
  type EstadisticasResponse,
  type RegistroOperativoConsultaDto,
  type RegistrosPaginadosResponse,
  type SerieFechaDto,
  type SerieMesDto,
  type TotalesAcumuladosDto,
} from '../estadisticas/models/estadisticas.model'
import type { ComparativaExcelPayload } from '../estadisticas/services/estadisticas.service'
import {
  calcularKgDesdeM3,
  type ConfirmarReporteRequest,
  type ConfirmarReporteResponse,
} from '../reportes/models/reporte.model'
import type {
  ActualizarEstadoUsuarioRequest,
  ActualizarUsuarioRequest,
  CrearUsuarioRequest,
} from '../usuarios/models/usuario.model'
import {
  createDemoPreviewReport,
  createDemoSeedData,
  DEMO_CATEGORIAS_CATALOGO,
  type DemoSeedData,
} from './demoDataset'
import {
  buildDemoSession,
  DEMO_SESSION_STORAGE_KEY,
  isDemoModeActive,
} from './demoMode'

let store: DemoSeedData = createDemoSeedData()
let demoSolicitudes: SolicitudEliminacionCargaDto[] = []
let nextDemoSolicitudId = 501
let storeVersion = 0
const versionListeners = new Set<() => void>()

export function getDemoStoreVersion(): number {
  return storeVersion
}

export function subscribeDemoStoreVersion(listener: () => void): () => void {
  versionListeners.add(listener)
  return () => {
    versionListeners.delete(listener)
  }
}

export function resetDemoStore(): void {
  store = createDemoSeedData()
  demoSolicitudes = []
  nextDemoSolicitudId = 501
  storeVersion += 1
  for (const listener of versionListeners) {
    listener()
  }
}

function getDemoRecordsForCurrentUser(): RegistroOperativoConsultaDto[] {
  const user = getCurrentDemoUser()
  if (user.rol !== USER_ROLES.ANALISTA) return store.registros

  const allowedCatNames =
    user.categoriasPermitidasIds && user.categoriasPermitidasIds.length > 0
      ? new Set(
          DEMO_CATEGORIAS_CATALOGO.filter((c) =>
            user.categoriasPermitidasIds?.includes(c.id),
          ).map((c) => c.nombre),
        )
      : null

  return store.registros.filter((r) => {
    if (allowedCatNames && !allowedCatNames.has(r.categoria)) return false
    if (user.fechaInicioPermitida && r.fecha < user.fechaInicioPermitida) {
      return false
    }
    if (user.fechaFinPermitida && r.fecha > user.fechaFinPermitida) {
      return false
    }
    return true
  })
}

function round2(n: number): number {
  return Math.round(n * 100) / 100
}

function normalizeSearch(value: string): string {
  return value
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .trim()
}

function simulateDelay(ms: number, signal?: AbortSignal): Promise<void> {
  if (signal?.aborted) {
    return Promise.reject(
      new DOMException('Solicitud cancelada por el usuario.', 'AbortError'),
    )
  }

  return new Promise<void>((resolve, reject) => {
    const timer = window.setTimeout(() => {
      signal?.removeEventListener('abort', onAbort)
      resolve()
    }, ms)

    const onAbort = () => {
      window.clearTimeout(timer)
      reject(
        new DOMException('Solicitud cancelada por el usuario.', 'AbortError'),
      )
    }

    signal?.addEventListener('abort', onAbort, { once: true })
  })
}

function getQueryString(query: HttpQueryParams | undefined, key: string): string | undefined {
  const val = query?.[key]
  if (val === undefined || val === null) return undefined
  if (Array.isArray(val)) return val[0] !== undefined ? String(val[0]) : undefined
  const s = String(val).trim()
  return s || undefined
}

function getQueryNumber(query: HttpQueryParams | undefined, key: string): number | undefined {
  const raw = getQueryString(query, key)
  if (!raw) return undefined
  const n = Number(raw)
  return Number.isFinite(n) ? n : undefined
}

function getQueryNumberArray(query: HttpQueryParams | undefined, key: string): number[] | undefined {
  const val = query?.[key]
  if (val === undefined || val === null) return undefined
  const arr = Array.isArray(val) ? val : [val]
  const nums = arr
    .map((item) => Number(item))
    .filter((n) => Number.isInteger(n) && n > 0)
  return nums.length > 0 ? nums : undefined
}

function filterRegistros(
  registros: readonly RegistroOperativoConsultaDto[],
  params: {
    fechaInicio?: string
    fechaFin?: string
    mes?: number
    anio?: number
    categoriaIds?: readonly number[]
    noCuadrilla?: number
    texto?: string
  },
): RegistroOperativoConsultaDto[] {
  const allowedCategoryNames =
    params.categoriaIds && params.categoriaIds.length > 0
      ? new Set(
          DEMO_CATEGORIAS_CATALOGO.filter((c) =>
            params.categoriaIds!.includes(c.id),
          ).map((c) => normalizeSearch(c.nombre)),
        )
      : null

  const queryText = params.texto ? normalizeSearch(params.texto) : ''

  return registros.filter((reg) => {
    if (params.fechaInicio && reg.fecha < params.fechaInicio) return false
    if (params.fechaFin && reg.fecha > params.fechaFin) return false

    if (params.anio !== undefined || params.mes !== undefined) {
      const [yStr, mStr] = reg.fecha.split('-')
      const y = Number(yStr)
      const m = Number(mStr)
      if (params.anio !== undefined && y !== params.anio) return false
      if (params.mes !== undefined && m !== params.mes) return false
    }

    if (
      allowedCategoryNames &&
      !allowedCategoryNames.has(normalizeSearch(reg.categoria))
    ) {
      return false
    }

    if (
      params.noCuadrilla !== undefined &&
      reg.noCuadrilla !== params.noCuadrilla
    ) {
      return false
    }

    if (queryText) {
      const haystack = normalizeSearch(
        [
          reg.ubicacion,
          reg.solicitadoRaw,
          reg.numeroOficio ?? '',
          reg.categoria,
          reg.actividades.join(' '),
        ].join(' '),
      )
      if (!haystack.includes(queryText)) return false
    }

    return true
  })
}

function computeTotales(
  registros: readonly RegistroOperativoConsultaDto[],
): TotalesAcumuladosDto {
  let ml = 0
  let m2 = 0
  let m3 = 0
  let kg = 0

  for (const r of registros) {
    ml += r.ml
    m2 += r.m2
    m3 += r.m3
    kg += r.kg
  }

  return {
    totalRegistros: registros.length,
    ml: round2(ml),
    m2: round2(m2),
    m3: round2(m3),
    kg: round2(kg),
  }
}

function buildEstadisticasResponse(
  registros: readonly RegistroOperativoConsultaDto[],
): EstadisticasResponse {
  const totales = computeTotales(registros)

  const catMap = new Map<string, EstadisticaCategoriaDto>()
  const actMap = new Map<string, EstadisticaActividadDto>()
  const fechaMap = new Map<string, SerieFechaDto>()
  const mesMap = new Map<string, SerieMesDto>()

  const catIdByNorm = new Map<string, { id: number; nombre: string }>()
  for (const c of DEMO_CATEGORIAS_CATALOGO) {
    catIdByNorm.set(normalizeSearch(c.nombre), { id: c.id, nombre: c.nombre })
  }

  const actByClave = new Map<string, { id: number; clave: string; nombre: string }>()
  for (const a of ACTIVIDADES_CATALOGO) {
    actByClave.set(a.clave.toUpperCase(), a)
  }

  for (const r of registros) {
    const catInfo = catIdByNorm.get(normalizeSearch(r.categoria)) ?? {
      id: 9,
      nombre: r.categoria || 'Otros',
    }
    const existingCat = catMap.get(catInfo.nombre)
    if (existingCat) {
      existingCat.totalRegistros += 1
      existingCat.ml = round2(existingCat.ml + r.ml)
      existingCat.m2 = round2(existingCat.m2 + r.m2)
      existingCat.m3 = round2(existingCat.m3 + r.m3)
      existingCat.kg = round2(existingCat.kg + r.kg)
    } else {
      catMap.set(catInfo.nombre, {
        categoriaId: catInfo.id,
        categoria: catInfo.nombre,
        totalRegistros: 1,
        ml: r.ml,
        m2: r.m2,
        m3: r.m3,
        kg: r.kg,
      })
    }

    for (const actClaveRaw of r.actividades) {
      const clave = actClaveRaw.trim().toUpperCase()
      if (!clave) continue
      const actInfo = actByClave.get(clave) ?? {
        id: 99,
        clave,
        nombre: actClaveRaw.trim(),
      }
      const existingAct = actMap.get(actInfo.clave)
      if (existingAct) {
        existingAct.totalRegistros += 1
        existingAct.ml = round2(existingAct.ml + r.ml)
        existingAct.m2 = round2(existingAct.m2 + r.m2)
        existingAct.m3 = round2(existingAct.m3 + r.m3)
        existingAct.kg = round2(existingAct.kg + r.kg)
      } else {
        actMap.set(actInfo.clave, {
          actividadId: actInfo.id,
          clave: actInfo.clave,
          actividad: actInfo.nombre,
          totalRegistros: 1,
          ml: r.ml,
          m2: r.m2,
          m3: r.m3,
          kg: r.kg,
        })
      }
    }

    const existingFecha = fechaMap.get(r.fecha)
    if (existingFecha) {
      existingFecha.totalRegistros += 1
      existingFecha.ml = round2(existingFecha.ml + r.ml)
      existingFecha.m2 = round2(existingFecha.m2 + r.m2)
      existingFecha.m3 = round2(existingFecha.m3 + r.m3)
      existingFecha.kg = round2(existingFecha.kg + r.kg)
    } else {
      fechaMap.set(r.fecha, {
        fecha: r.fecha,
        totalRegistros: 1,
        ml: r.ml,
        m2: r.m2,
        m3: r.m3,
        kg: r.kg,
      })
    }

    const [yStr, mStr] = r.fecha.split('-')
    const anio = Number(yStr)
    const mes = Number(mStr)
    if (Number.isInteger(anio) && Number.isInteger(mes)) {
      const periodo = `${yStr}-${mStr}`
      const existingMes = mesMap.get(periodo)
      if (existingMes) {
        existingMes.totalRegistros += 1
        existingMes.ml = round2(existingMes.ml + r.ml)
        existingMes.m2 = round2(existingMes.m2 + r.m2)
        existingMes.m3 = round2(existingMes.m3 + r.m3)
        existingMes.kg = round2(existingMes.kg + r.kg)
      } else {
        mesMap.set(periodo, {
          anio,
          mes,
          periodo,
          totalRegistros: 1,
          ml: r.ml,
          m2: r.m2,
          m3: r.m3,
          kg: r.kg,
        })
      }
    }
  }

  return {
    totales,
    porCategoria: Array.from(catMap.values()).sort((a, b) => b.kg - a.kg),
    porActividad: Array.from(actMap.values()).sort(
      (a, b) => b.totalRegistros - a.totalRegistros,
    ),
    seriesPorFecha: Array.from(fechaMap.values()).sort((a, b) =>
      a.fecha.localeCompare(b.fecha),
    ),
    seriesPorMes: Array.from(mesMap.values()).sort((a, b) =>
      a.periodo.localeCompare(b.periodo),
    ),
  }
}

function getCurrentDemoUser(): Usuario {
  try {
    const raw = window.sessionStorage.getItem(DEMO_SESSION_STORAGE_KEY)
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<AuthSession>
      if (parsed.usuario && typeof parsed.usuario.id === 'number') {
        const live = store.usuarios.find((u) => u.id === parsed.usuario!.id)
        return live ? { ...live } : parsed.usuario
      }
    }
  } catch {
    // Fallback al primer usuario demo
  }
  return { ...store.usuarios[0] }
}

function escapeCsvCell(value: string | number | null | undefined): string {
  if (value === null || value === undefined) return ''
  let text = String(value).replace(/\r\n|\r|\n/g, ' ')
  if (text.length > 0 && /^[=+\-@\t]/.test(text)) {
    text = `'${text}`
  }
  if (text.includes(',') || text.includes('"')) {
    return `"${text.replace(/"/g, '""')}"`
  }
  return text
}

function makeCsvBlob(lines: string[]): Blob {
  return new Blob([`\uFEFF${lines.join('\r\n')}`], {
    type: 'text/csv;charset=utf-8;',
  })
}

async function handleDemoRequest<T>(
  path: string,
  options: HttpRequestOptions = {},
): Promise<T> {
  const method = (options.method ?? 'GET').toUpperCase()
  const normalizedPath = path.startsWith('/') ? path : `/${path}`
  const delayMs =
    normalizedPath === API_ENDPOINTS.REPORTES.PREVISUALIZAR ? 650 : 140

  await simulateDelay(delayMs, options.signal)

  // AUTH
  if (normalizedPath === API_ENDPOINTS.AUTH.LOGIN && method === 'POST') {
    const creds = (options.body ?? {}) as Partial<LoginCredentials>
    const username = (creds.username ?? '').trim().toLowerCase()

    const matchedUser = store.usuarios.find(
      (u) => u.username.toLowerCase() === username,
    )
    if (matchedUser && !matchedUser.activo) {
      throw new HttpError(
        'Esta cuenta de demostración está inactiva. Prueba con otra o entra con un clic.',
        { status: 403 },
      )
    }

    let role: UserRole = USER_ROLES.DESARROLLADOR
    if (matchedUser) {
      role = matchedUser.rol
    } else if (username.includes('jefa')) {
      role = USER_ROLES.JEFATURA
    } else if (username.includes('analista')) {
      role = USER_ROLES.ANALISTA
    } else if (username.includes('coord') || username.includes('consulta')) {
      role = USER_ROLES.COORDINADOR
    } else if (username.includes('captur')) {
      role = USER_ROLES.CAPTURADOR
    }

    const session = buildDemoSession(role)
    if (matchedUser) {
      session.usuario = { ...matchedUser }
    }
    return session as T
  }

  if (normalizedPath === API_ENDPOINTS.AUTH.ME && method === 'GET') {
    return getCurrentDemoUser() as T
  }

  // ESTADISTICAS
  if (
    normalizedPath === API_ENDPOINTS.ESTADISTICAS.CATEGORIAS &&
    method === 'GET'
  ) {
    const activeUser = getCurrentDemoUser()
    if (
      activeUser.rol === USER_ROLES.ANALISTA &&
      activeUser.categoriasPermitidasIds &&
      activeUser.categoriasPermitidasIds.length > 0
    ) {
      return DEMO_CATEGORIAS_CATALOGO.filter((c) =>
        activeUser.categoriasPermitidasIds?.includes(c.id),
      ).map((c) => ({ ...c })) as T
    }
    return DEMO_CATEGORIAS_CATALOGO.map((c) => ({ ...c })) as T
  }

  if (normalizedPath === API_ENDPOINTS.ESTADISTICAS.BASE && method === 'GET') {
    const scopedRecords = getDemoRecordsForCurrentUser()
    const filtered = filterRegistros(scopedRecords, {
      fechaInicio: getQueryString(options.query, 'fechaInicio'),
      fechaFin: getQueryString(options.query, 'fechaFin'),
      mes: getQueryNumber(options.query, 'mes'),
      anio: getQueryNumber(options.query, 'anio'),
      categoriaIds: getQueryNumberArray(options.query, 'categoriaIds'),
    })
    return buildEstadisticasResponse(filtered) as T
  }

  if (
    normalizedPath === API_ENDPOINTS.ESTADISTICAS.REGISTROS &&
    method === 'GET'
  ) {
    const scopedRecords = getDemoRecordsForCurrentUser()
    const filtered = filterRegistros(scopedRecords, {
      fechaInicio: getQueryString(options.query, 'fechaInicio'),
      fechaFin: getQueryString(options.query, 'fechaFin'),
      mes: getQueryNumber(options.query, 'mes'),
      anio: getQueryNumber(options.query, 'anio'),
      categoriaIds: getQueryNumberArray(options.query, 'categoriaIds'),
      noCuadrilla: getQueryNumber(options.query, 'noCuadrilla'),
      texto: getQueryString(options.query, 'texto'),
    }).sort((a, b) => b.fecha.localeCompare(a.fecha) || b.id - a.id)

    const limite = getQueryNumber(options.query, 'limite') ?? 25
    const offset = getQueryNumber(options.query, 'offset') ?? 0
    const response: RegistrosPaginadosResponse = {
      items: filtered.slice(offset, offset + limite),
      total: filtered.length,
      totales: computeTotales(filtered),
      limite,
      offset,
    }
    return response as T
  }

  // REPORTES & CARGAS
  if (
    normalizedPath === API_ENDPOINTS.REPORTES.PREVISUALIZAR &&
    method === 'POST'
  ) {
    let fileName = 'Reporte_Demo_Abril_2026.xlsx'
    if (options.body instanceof FormData) {
      const fileEntry = options.body.get('archivo')
      if (fileEntry instanceof File && fileEntry.name) {
        fileName = fileEntry.name
      }
    }
    return createDemoPreviewReport(fileName) as T
  }

  if (
    normalizedPath === API_ENDPOINTS.REPORTES.CONFIRMAR &&
    method === 'POST'
  ) {
    const req = options.body as ConfirmarReporteRequest
    const mes = req.mes ?? 4
    const anio = req.anio ?? 2026
    const existingIndex = store.cargas.findIndex(
      (c) => c.mes === mes && c.anio === anio,
    )
    let reemplazoCargaPrevia = false

    if (existingIndex >= 0) {
      const oldCargaId = store.cargas[existingIndex].id
      store.cargas.splice(existingIndex, 1)
      store.registros = store.registros.filter((r) => r.cargaId !== oldCargaId)
      reemplazoCargaPrevia = true
    }

    const cargaId = store.nextCargaId++
    const activeUser = getCurrentDemoUser()
    let totalMl = 0
    let totalM2 = 0
    let totalM3 = 0
    let totalKg = 0

    for (const row of req.registros) {
      const kg = calcularKgDesdeM3(row.m3, DEFAULT_KG_PER_M3)
      totalMl = round2(totalMl + row.ml)
      totalM2 = round2(totalM2 + row.m2)
      totalM3 = round2(totalM3 + row.m3)
      totalKg = round2(totalKg + kg)

      store.registros.push({
        id: store.nextRegistroId++,
        cargaId,
        fecha: row.fecha,
        noCuadrilla: row.noCuadrilla,
        ubicacion: row.ubicacion,
        solicitadoRaw: row.solicitadoRaw,
        numeroOficio: row.numeroOficio,
        categoria: row.categoria,
        actividades: [...row.actividades],
        ml: row.ml,
        m2: row.m2,
        m3: row.m3,
        kg,
      })
    }

    store.cargas.push({
      id: cargaId,
      mes,
      anio,
      nombreArchivo: req.nombreArchivo || 'Reporte_Demo.xlsx',
      usuarioId: activeUser.id,
      usuarioNombre: activeUser.nombreCompleto,
      fechaCarga: new Date().toISOString(),
      totalRegistros: req.registros.length,
      totalMl,
      totalM2,
      totalM3,
      totalKg,
    })

    const response: ConfirmarReporteResponse = {
      cargaId,
      mes,
      anio,
      nombreArchivo: req.nombreArchivo || 'Reporte_Demo.xlsx',
      totalRegistrosGuardados: req.registros.length,
      totalKgCalculado: totalKg,
      reemplazoCargaPrevia,
    }
    return response as T
  }

  if (normalizedPath === API_ENDPOINTS.REPORTES.CARGAS && method === 'GET') {
    const activeUser = getCurrentDemoUser()
    let list = store.cargas.map((carga) => {
      const pending = demoSolicitudes.find(
        (s) => s.cargaId === carga.id && s.estado === 'Pendiente',
      )
      return {
        ...carga,
        solicitudPendiente: pending
          ? {
              id: pending.id,
              motivo: pending.motivo,
              usuarioId: pending.usuarioId,
              usuarioNombre: pending.usuarioNombre,
              creadoEn: pending.creadoEn,
            }
          : null,
      }
    })

    if (activeUser.rol === USER_ROLES.CAPTURADOR) {
      const propias = list.filter((c) => c.usuarioId === activeUser.id)
      list = propias.length > 0 ? propias : list.slice(0, 2)
    }

    const sorted: CargaMensualAdminDto[] = list.sort(
      (a, b) => b.anio - a.anio || b.mes - a.mes || b.id - a.id,
    )
    return sorted as T
  }

  const solicitarMatch = normalizedPath.match(
    /^\/reportes\/cargas\/(\d+)\/solicitar-eliminacion$/,
  )
  if (solicitarMatch && method === 'POST') {
    const cargaId = Number(solicitarMatch[1])
    const carga = store.cargas.find((c) => c.id === cargaId)
    if (!carga) {
      throw new HttpError('No se encontró la carga mensual en el entorno demo.', {
        status: 404,
      })
    }
    const yaPendiente = demoSolicitudes.some(
      (s) => s.cargaId === cargaId && s.estado === 'Pendiente',
    )
    if (yaPendiente) {
      throw new HttpError(
        'Ya existe una solicitud de eliminación pendiente para esta carga mensual.',
        { status: 409 },
      )
    }
    const body = options.body as { motivo?: string }
    const activeUser = getCurrentDemoUser()
    if (demoSolicitudes.some((s) => s.cargaId === carga.id && s.estado === 'Pendiente')) {
      throw new HttpError('La carga ya tiene una solicitud pendiente.', { status: 409 })
    }
    const created: SolicitudEliminacionCargaDto = {
      id: nextDemoSolicitudId++,
      cargaId: carga.id,
      mes: carga.mes,
      anio: carga.anio,
      nombreArchivo: carga.nombreArchivo,
      usuarioId: activeUser.id,
      usuarioNombre: activeUser.nombreCompleto,
      motivo: body.motivo?.trim() || 'Solicitud desde entorno demo',
      estado: 'Pendiente',
      creadoEn: new Date().toISOString(),
    }
    demoSolicitudes.unshift(created)
    return created as T
  }

  if (
    normalizedPath === API_ENDPOINTS.REPORTES.SOLICITUDES_ELIMINACION &&
    method === 'GET'
  ) {
    const activeUser = getCurrentDemoUser()
    const list =
      activeUser.rol === USER_ROLES.CAPTURADOR
        ? demoSolicitudes.filter((s) => s.usuarioId === activeUser.id)
        : demoSolicitudes
    return [...list] as T
  }

  const aprobarMatch = normalizedPath.match(
    /^\/reportes\/solicitudes-eliminacion\/(\d+)\/aprobar$/,
  )
  if (aprobarMatch && method === 'POST') {
    const solId = Number(aprobarMatch[1])
    const sol = demoSolicitudes.find((s) => s.id === solId)
    if (!sol) {
      throw new HttpError('No se encontró la solicitud en el entorno demo.', {
        status: 404,
      })
    }
    const idx = store.cargas.findIndex((c) => c.id === sol.cargaId)
    let deletedRows = 0
    if (idx >= 0) {
      store.cargas.splice(idx, 1)
      const beforeLen = store.registros.length
      store.registros = store.registros.filter((r) => r.cargaId !== sol.cargaId)
      deletedRows = beforeLen - store.registros.length
    }
    demoSolicitudes = demoSolicitudes.filter((s) => s.cargaId !== sol.cargaId)
    const response: EliminarCargaResponse = {
      id: sol.cargaId,
      mes: sol.mes,
      anio: sol.anio,
      nombreArchivo: sol.nombreArchivo,
      registrosEliminados: deletedRows,
      mensaje: `Solicitud aprobada: carga #${sol.cargaId} eliminada en el entorno demo.`,
    }
    return response as T
  }

  const rechazarMatch = normalizedPath.match(
    /^\/reportes\/solicitudes-eliminacion\/(\d+)\/rechazar$/,
  )
  if (rechazarMatch && method === 'POST') {
    const solId = Number(rechazarMatch[1])
    const sol = demoSolicitudes.find((s) => s.id === solId)
    if (!sol) {
      throw new HttpError('No se encontró la solicitud en el entorno demo.', {
        status: 404,
      })
    }
    sol.estado = 'Rechazada'
    sol.resueltoEn = new Date().toISOString()
    return { ...sol } as T
  }

  const deleteCargaMatch = normalizedPath.match(/^\/reportes\/cargas\/(\d+)$/)
  if (deleteCargaMatch && method === 'DELETE') {
    const id = Number(deleteCargaMatch[1])
    const idx = store.cargas.findIndex((c) => c.id === id)
    if (idx < 0) {
      throw new HttpError('No se encontró la carga mensual en el entorno demo.', {
        status: 404,
      })
    }

    const removed = store.cargas[idx]
    store.cargas.splice(idx, 1)
    const beforeLen = store.registros.length
    store.registros = store.registros.filter((r) => r.cargaId !== id)
    const deletedRows = beforeLen - store.registros.length

    const response: EliminarCargaResponse = {
      id: removed.id,
      mes: removed.mes,
      anio: removed.anio,
      nombreArchivo: removed.nombreArchivo,
      registrosEliminados: deletedRows,
      mensaje: `Carga #${removed.id} eliminada del entorno demo (${deletedRows} registros removidos).`,
    }
    return response as T
  }

  // USUARIOS
  if (normalizedPath === API_ENDPOINTS.USUARIOS.BASE && method === 'GET') {
    return store.usuarios.map((u) => ({ ...u })) as T
  }

  if (normalizedPath === API_ENDPOINTS.USUARIOS.BASE && method === 'POST') {
    const req = options.body as CrearUsuarioRequest
    const normalizedUsername = req.username.trim().toLowerCase()
    const duplicate = store.usuarios.some(
      (u) => u.username.toLowerCase() === normalizedUsername,
    )
    if (duplicate) {
      throw new HttpError(
        `El usuario '${normalizedUsername}' ya existe en el entorno demo.`,
        { status: 409 },
      )
    }

    const created: Usuario = {
      id: store.nextUserId++,
      nombreCompleto: req.nombreCompleto.trim(),
      username: normalizedUsername,
      rol: req.rol,
      activo: true,
      categoriasPermitidasIds: req.categoriasPermitidasIds ?? null,
      fechaInicioPermitida: req.fechaInicioPermitida ?? null,
      fechaFinPermitida: req.fechaFinPermitida ?? null,
    }
    store.usuarios.unshift(created)
    return { ...created } as T
  }

  const userEstadoMatch = normalizedPath.match(/^\/usuarios\/(\d+)\/estado$/)
  if (userEstadoMatch && method === 'PATCH') {
    const id = Number(userEstadoMatch[1])
    const req = options.body as ActualizarEstadoUsuarioRequest
    const user = store.usuarios.find((u) => u.id === id)
    if (!user) {
      throw new HttpError('Usuario no encontrado en el entorno demo.', {
        status: 404,
      })
    }
    user.activo = Boolean(req.activo)
    return { ...user } as T
  }

  const userByIdMatch = normalizedPath.match(/^\/usuarios\/(\d+)$/)
  if (userByIdMatch && method === 'PUT') {
    const id = Number(userByIdMatch[1])
    const req = options.body as ActualizarUsuarioRequest
    const user = store.usuarios.find((u) => u.id === id)
    if (!user) {
      throw new HttpError('Usuario no encontrado en el entorno demo.', {
        status: 404,
      })
    }
    const normalizedUsername = req.username.trim().toLowerCase()
    const duplicate = store.usuarios.some(
      (u) => u.id !== id && u.username.toLowerCase() === normalizedUsername,
    )
    if (duplicate) {
      throw new HttpError(
        `El usuario '${normalizedUsername}' ya está en uso en el entorno demo.`,
        { status: 409 },
      )
    }
    user.nombreCompleto = req.nombreCompleto.trim()
    user.username = normalizedUsername
    user.rol = req.rol
    return { ...user } as T
  }

  throw new HttpError(
    `Ruta demo no implementada: ${method} ${normalizedPath}`,
    { status: 404 },
  )
}

function buildRegistrosCsvLines(
  registros: readonly RegistroOperativoConsultaDto[],
): string[] {
  const lines = [
    'Fecha,Cuadrilla,Categoría,Ubicación,Solicitado,Folio/Oficio,Actividades,ML,M2,M3,KG',
  ]
  for (const r of registros) {
    lines.push(
      [
        r.fecha,
        r.noCuadrilla ?? '',
        r.categoria,
        r.ubicacion,
        r.solicitadoRaw,
        r.numeroOficio ?? '',
        r.actividades.join(' / '),
        r.ml,
        r.m2,
        r.m3,
        r.kg,
      ]
        .map(escapeCsvCell)
        .join(','),
    )
  }
  return lines
}

async function handleDemoBlobRequest(
  path: string,
  options: HttpRequestOptions = {},
): Promise<HttpBlobResponse> {
  await simulateDelay(260, options.signal)
  const normalizedPath = path.startsWith('/') ? path : `/${path}`

  if (normalizedPath === API_ENDPOINTS.ESTADISTICAS.EXPORTAR_COMPARATIVA_EXCEL) {
    const payload = options.body as ComparativaExcelPayload
    const scopedRecords = getDemoRecordsForCurrentUser()
    const statsA = buildEstadisticasResponse(
      filterRegistros(scopedRecords, payload.filtroA as EstadisticasFiltroQuery),
    )
    const statsB = buildEstadisticasResponse(
      filterRegistros(scopedRecords, payload.filtroB as EstadisticasFiltroQuery),
    )

    const lines = [
      'COMPARATIVA DEMO — DIRECCIÓN DE LIMPIEZA URBANA (DATOS FICTICIOS)',
      `Periodo A,${escapeCsvCell(payload.etiquetaA)}`,
      `Periodo B,${escapeCsvCell(payload.etiquetaB)}`,
      '',
      'Métrica,Periodo A,Periodo B,Diferencia',
      `Actividades,${statsA.totales.totalRegistros},${statsB.totales.totalRegistros},${statsA.totales.totalRegistros - statsB.totales.totalRegistros}`,
      `Barrido (ml),${statsA.totales.ml},${statsB.totales.ml},${round2(statsA.totales.ml - statsB.totales.ml)}`,
      `Superficie (m²),${statsA.totales.m2},${statsB.totales.m2},${round2(statsA.totales.m2 - statsB.totales.m2)}`,
      `Volumen (m³),${statsA.totales.m3},${statsB.totales.m3},${round2(statsA.totales.m3 - statsB.totales.m3)}`,
      `Peso (kg),${statsA.totales.kg},${statsB.totales.kg},${round2(statsA.totales.kg - statsB.totales.kg)}`,
    ]
    return {
      blob: makeCsvBlob(lines),
      filename: 'demo_comparativa_limpieza.csv',
    }
  }

  const filtered = filterRegistros(getDemoRecordsForCurrentUser(), {
    fechaInicio: getQueryString(options.query, 'fechaInicio'),
    fechaFin: getQueryString(options.query, 'fechaFin'),
    mes: getQueryNumber(options.query, 'mes'),
    anio: getQueryNumber(options.query, 'anio'),
    categoriaIds: getQueryNumberArray(options.query, 'categoriaIds'),
    noCuadrilla: getQueryNumber(options.query, 'noCuadrilla'),
    texto: getQueryString(options.query, 'texto'),
  })

  if (normalizedPath === API_ENDPOINTS.ESTADISTICAS.EXPORTAR_EXCEL) {
    const stats = buildEstadisticasResponse(filtered)
    const t = stats.totales
    const lines = [
      'REPORTE DEMO — DIRECCIÓN DE LIMPIEZA URBANA (DATOS FICTICIOS)',
      'Actividades,Barrido (ml),Superficie (m²),Volumen (m³),Peso (kg)',
      [t.totalRegistros, t.ml, t.m2, t.m3, t.kg].map(escapeCsvCell).join(','),
      '',
      'DESGLOSE POR CATEGORÍA',
      'Categoría,Actividades,Barrido (ml),Superficie (m²),Volumen (m³),Peso (kg)',
      ...stats.porCategoria.map((c) =>
        [c.categoria, c.totalRegistros, c.ml, c.m2, c.m3, c.kg]
          .map(escapeCsvCell)
          .join(','),
      ),
      '',
      'REGISTROS FILTRADOS',
      ...buildRegistrosCsvLines(filtered),
    ]
    return {
      blob: makeCsvBlob(lines),
      filename: 'demo_estadisticas_resumen.csv',
    }
  }

  return {
    blob: makeCsvBlob(buildRegistrosCsvLines(filtered)),
    filename:
      normalizedPath === API_ENDPOINTS.ESTADISTICAS.EXPORTAR_BUSCADOR_EXCEL
        ? 'demo_busqueda_registros.csv'
        : 'demo_limpieza_registros.csv',
  }
}

export function initDemoHttpInterceptor(): void {
  registerDemoHttpHandlers({
    isActive: isDemoModeActive,
    request: handleDemoRequest,
    requestBlob: handleDemoBlobRequest,
  })
}
