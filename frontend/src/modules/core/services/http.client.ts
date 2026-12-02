import { API_BASE_URL, HTTP_TIMEOUT_MS } from '../config/api.config'

export type QueryParamPrimitive = string | number | boolean
export type QueryParamValue =
  | QueryParamPrimitive
  | readonly QueryParamPrimitive[]
  | null
  | undefined

export type HttpQueryParams = Record<string, QueryParamValue>

export interface HttpRequestOptions {
  method?: 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE'
  query?: HttpQueryParams
  body?: unknown
  headers?: Record<string, string>
  signal?: AbortSignal
  timeoutMs?: number
  skipAuth?: boolean
  handleUnauthorized?: boolean
}

export interface HttpErrorOptions {
  status: number
  isTimeout?: boolean
  isNetworkError?: boolean
  details?: unknown
}

export class HttpError extends Error {
  readonly status: number
  readonly isTimeout: boolean
  readonly isNetworkError: boolean
  readonly isUnauthorized: boolean
  readonly isForbidden: boolean
  readonly details?: unknown

  constructor(message: string, options: HttpErrorOptions) {
    super(message)
    this.name = 'HttpError'
    this.status = options.status
    this.isTimeout = Boolean(options.isTimeout)
    this.isNetworkError = Boolean(options.isNetworkError)
    this.isUnauthorized = options.status === 401
    this.isForbidden = options.status === 403
    this.details = options.details
  }
}

type TokenProvider = () => string | null
type UnauthorizedListener = (message: string) => void

export interface DemoHttpHandlers {
  isActive: () => boolean
  request: <T>(path: string, options?: HttpRequestOptions) => Promise<T>
  requestBlob: (
    path: string,
    options?: HttpRequestOptions,
  ) => Promise<HttpBlobResponse>
}

let tokenProvider: TokenProvider = () => null
let demoHttpHandlers: DemoHttpHandlers | null = null
const unauthorizedListeners = new Set<UnauthorizedListener>()

export function registerAuthTokenProvider(provider: TokenProvider): void {
  tokenProvider = provider
}

export function registerDemoHttpHandlers(handlers: DemoHttpHandlers): void {
  demoHttpHandlers = handlers
}

export function subscribeUnauthorized(
  listener: UnauthorizedListener,
): () => void {
  unauthorizedListeners.add(listener)
  return () => {
    unauthorizedListeners.delete(listener)
  }
}

function notifyUnauthorized(message: string): void {
  for (const listener of unauthorizedListeners) {
    listener(message)
  }
}

function buildUrl(path: string, query?: HttpQueryParams): string {
  const normalizedPath = path.startsWith('/') ? path : `/${path}`
  const base = path.startsWith('http://') || path.startsWith('https://')
    ? path
    : `${API_BASE_URL}${normalizedPath}`

  if (!query) return base

  const params = new URLSearchParams()
  for (const [key, rawValue] of Object.entries(query)) {
    if (rawValue === undefined || rawValue === null) continue

    if (Array.isArray(rawValue)) {
      for (const item of rawValue) {
        if (item !== undefined && item !== null && String(item).trim() !== '') {
          params.append(key, String(item))
        }
      }
      continue
    }

    const stringValue = String(rawValue)
    if (stringValue.trim() === '') continue
    params.append(key, stringValue)
  }

  const queryString = params.toString()
  if (!queryString) return base

  return base.includes('?') ? `${base}&${queryString}` : `${base}?${queryString}`
}

function extractBackendMessage(payload: unknown): string | null {
  if (!payload || typeof payload !== 'object') return null

  const record = payload as Record<string, unknown>

  if (typeof record.mensaje === 'string' && record.mensaje.trim()) {
    return record.mensaje.trim()
  }

  if (typeof record.message === 'string' && record.message.trim()) {
    return record.message.trim()
  }

  if (record.errors && typeof record.errors === 'object') {
    const errorsObj = record.errors as Record<string, unknown>
    for (const value of Object.values(errorsObj)) {
      if (Array.isArray(value)) {
        const first = value.find(
          (item): item is string => typeof item === 'string' && item.trim().length > 0,
        )
        if (first) return first.trim()
      }
    }
  }

  if (typeof record.detail === 'string' && record.detail.trim()) {
    return record.detail.trim()
  }

  if (typeof record.title === 'string' && record.title.trim()) {
    return record.title.trim()
  }

  return null
}

function getDefaultStatusMessage(status: number): string {
  switch (status) {
    case 400:
      return 'La solicitud contiene datos inválidos. Verifica la información e intenta nuevamente.'
    case 401:
      return 'Tu sesión ha expirado o no es válida. Inicia sesión nuevamente.'
    case 403:
      return 'No tienes permisos para realizar esta acción.'
    case 404:
      return 'No se encontró el recurso solicitado.'
    case 409:
      return 'Ya existe un registro con los mismos datos.'
    case 413:
      return 'El archivo o contenido enviado excede el tamaño máximo permitido.'
    case 429:
      return 'Demasiadas solicitudes en poco tiempo. Espera un momento e intenta nuevamente.'
    default:
      if (status >= 500) {
        return 'El servidor encontró un error al procesar la solicitud. Intenta nuevamente en unos momentos.'
      }
      return `Error inesperado del servidor (HTTP ${status}).`
  }
}

async function parseResponseBody(response: Response): Promise<unknown> {
  if (response.status === 204) return undefined

  const contentType = response.headers.get('content-type') ?? ''
  if (contentType.includes('application/json')) {
    try {
      return await response.json()
    } catch {
      return undefined
    }
  }

  const text = await response.text()
  if (!text.trim()) return undefined

  try {
    return JSON.parse(text) as unknown
  } catch {
    return text
  }
}

async function request<T>(
  path: string,
  options: HttpRequestOptions = {},
): Promise<T> {
  if (demoHttpHandlers?.isActive()) {
    return demoHttpHandlers.request<T>(path, options)
  }

  const {
    method = 'GET',
    query,
    body,
    headers: customHeaders,
    signal: externalSignal,
    timeoutMs = HTTP_TIMEOUT_MS,
    skipAuth = false,
    handleUnauthorized = true,
  } = options

  if (externalSignal?.aborted) {
    throw new DOMException('Solicitud cancelada por el usuario.', 'AbortError')
  }

  const controller = new AbortController()
  let timedOut = false
  let abortedByUser = false

  const onExternalAbort = () => {
    abortedByUser = true
    controller.abort()
  }

  externalSignal?.addEventListener('abort', onExternalAbort, { once: true })

  const timeoutId =
    timeoutMs > 0
      ? window.setTimeout(() => {
          timedOut = true
          controller.abort()
        }, timeoutMs)
      : null

  const headers = new Headers(customHeaders)
  headers.set('Accept', 'application/json')

  if (!skipAuth) {
    const token = tokenProvider()
    if (token) {
      headers.set('Authorization', `Bearer ${token}`)
    }
  }

  let requestBody: BodyInit | undefined
  if (body !== undefined && body !== null) {
    if (body instanceof FormData) {
      requestBody = body
    } else if (typeof body === 'string') {
      if (!headers.has('Content-Type')) {
        headers.set('Content-Type', 'application/json')
      }
      requestBody = body
    } else {
      headers.set('Content-Type', 'application/json')
      requestBody = JSON.stringify(body)
    }
  }

  const url = buildUrl(path, query)

  try {
    const response = await fetch(url, {
      method,
      headers,
      body: requestBody,
      signal: controller.signal,
    })

    const payload = await parseResponseBody(response)

    if (!response.ok) {
      const backendMessage = extractBackendMessage(payload)
      const message = backendMessage ?? getDefaultStatusMessage(response.status)

      if (response.status === 401 && !skipAuth && handleUnauthorized) {
        notifyUnauthorized(message)
      }

      throw new HttpError(message, {
        status: response.status,
        details: payload,
      })
    }

    return payload as T
  } catch (err) {
    if (err instanceof HttpError) {
      throw err
    }

    if (abortedByUser || externalSignal?.aborted) {
      throw new DOMException('Solicitud cancelada por el usuario.', 'AbortError')
    }

    if (timedOut) {
      throw new HttpError(
        'El servidor tardó demasiado en responder. Si estuvo inactivo, puede tardar hasta 60 segundos en iniciar; intenta nuevamente.',
        { status: 0, isTimeout: true },
      )
    }

    if (err instanceof DOMException && err.name === 'AbortError') {
      throw err
    }

    throw new HttpError(
      'No se pudo conectar con el servidor. Verifica tu conexión a internet o intenta nuevamente en unos segundos.',
      { status: 0, isNetworkError: true, details: err },
    )
  } finally {
    if (timeoutId !== null) {
      window.clearTimeout(timeoutId)
    }
    externalSignal?.removeEventListener('abort', onExternalAbort)
  }
}

export interface HttpBlobResponse {
  blob: Blob
  filename: string | null
}

function extractFilenameFromDisposition(header: string | null): string | null {
  if (!header) return null

  const utf8Match = header.match(/filename\*=UTF-8''([^;]+)/i)
  if (utf8Match?.[1]) {
    try {
      return decodeURIComponent(utf8Match[1].trim().replace(/^"|"$/g, ''))
    } catch {
      return utf8Match[1].trim().replace(/^"|"$/g, '')
    }
  }

  const plainMatch = header.match(/filename="?([^";]+)"?/i)
  return plainMatch?.[1]?.trim() ?? null
}

async function requestBlob(
  path: string,
  options: HttpRequestOptions = {},
): Promise<HttpBlobResponse> {
  if (demoHttpHandlers?.isActive()) {
    return demoHttpHandlers.requestBlob(path, options)
  }

  const {
    method = 'GET',
    query,
    body,
    headers: customHeaders,
    signal: externalSignal,
    timeoutMs = HTTP_TIMEOUT_MS,
    skipAuth = false,
    handleUnauthorized = true,
  } = options

  if (externalSignal?.aborted) {
    throw new DOMException('Solicitud cancelada por el usuario.', 'AbortError')
  }

  const controller = new AbortController()
  let timedOut = false
  let abortedByUser = false

  const onExternalAbort = () => {
    abortedByUser = true
    controller.abort()
  }

  externalSignal?.addEventListener('abort', onExternalAbort, { once: true })

  const timeoutId =
    timeoutMs > 0
      ? window.setTimeout(() => {
          timedOut = true
          controller.abort()
        }, timeoutMs)
      : null

  const headers = new Headers(customHeaders)
  if (!skipAuth) {
    const token = tokenProvider()
    if (token) {
      headers.set('Authorization', `Bearer ${token}`)
    }
  }

  let requestBody: BodyInit | undefined
  if (body !== undefined && body !== null) {
    if (typeof body === 'string') {
      if (!headers.has('Content-Type')) {
        headers.set('Content-Type', 'application/json')
      }
      requestBody = body
    } else {
      headers.set('Content-Type', 'application/json')
      requestBody = JSON.stringify(body)
    }
  }

  const url = buildUrl(path, query)

  try {
    const response = await fetch(url, {
      method,
      headers,
      body: requestBody,
      signal: controller.signal,
    })

    if (!response.ok) {
      const payload = await parseResponseBody(response)
      const backendMessage = extractBackendMessage(payload)
      const message = backendMessage ?? getDefaultStatusMessage(response.status)

      if (response.status === 401 && !skipAuth && handleUnauthorized) {
        notifyUnauthorized(message)
      }

      throw new HttpError(message, {
        status: response.status,
        details: payload,
      })
    }

    const blob = await response.blob()
    const filename = extractFilenameFromDisposition(
      response.headers.get('content-disposition'),
    )
    return { blob, filename }
  } catch (err) {
    if (err instanceof HttpError) {
      throw err
    }

    if (abortedByUser || externalSignal?.aborted) {
      throw new DOMException('Solicitud cancelada por el usuario.', 'AbortError')
    }

    if (timedOut) {
      throw new HttpError(
        'El servidor tardó demasiado en responder. Si estuvo inactivo, puede tardar hasta 60 segundos en iniciar; intenta nuevamente.',
        { status: 0, isTimeout: true },
      )
    }

    if (err instanceof DOMException && err.name === 'AbortError') {
      throw err
    }

    throw new HttpError(
      'No se pudo conectar con el servidor. Verifica tu conexión a internet o intenta nuevamente en unos segundos.',
      { status: 0, isNetworkError: true, details: err },
    )
  } finally {
    if (timeoutId !== null) {
      window.clearTimeout(timeoutId)
    }
    externalSignal?.removeEventListener('abort', onExternalAbort)
  }
}

export const httpClient = {
  request,

  getBlob(
    path: string,
    options?: Omit<HttpRequestOptions, 'method' | 'body'>,
  ): Promise<HttpBlobResponse> {
    return requestBlob(path, { ...options, method: 'GET' })
  },

  postBlob(
    path: string,
    body?: unknown,
    options?: Omit<HttpRequestOptions, 'method' | 'body'>,
  ): Promise<HttpBlobResponse> {
    return requestBlob(path, { ...options, method: 'POST', body })
  },

  get<T>(
    path: string,
    options?: Omit<HttpRequestOptions, 'method' | 'body'>,
  ): Promise<T> {
    return request<T>(path, { ...options, method: 'GET' })
  },

  post<T>(
    path: string,
    body?: unknown,
    options?: Omit<HttpRequestOptions, 'method' | 'body'>,
  ): Promise<T> {
    return request<T>(path, { ...options, method: 'POST', body })
  },

  put<T>(
    path: string,
    body?: unknown,
    options?: Omit<HttpRequestOptions, 'method' | 'body'>,
  ): Promise<T> {
    return request<T>(path, { ...options, method: 'PUT', body })
  },

  patch<T>(
    path: string,
    body?: unknown,
    options?: Omit<HttpRequestOptions, 'method' | 'body'>,
  ): Promise<T> {
    return request<T>(path, { ...options, method: 'PATCH', body })
  },

  delete<T>(
    path: string,
    options?: Omit<HttpRequestOptions, 'method'>,
  ): Promise<T> {
    return request<T>(path, { ...options, method: 'DELETE' })
  },
}
