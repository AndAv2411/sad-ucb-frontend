import axios, {
  AxiosError,
  AxiosHeaders,
  type AxiosInstance,
  type AxiosRequestConfig,
  type InternalAxiosRequestConfig,
} from 'axios'
import type { ProblemDetail } from '@/types/api'
import { getAccessToken, getRefreshToken, setTokens, notificarSesionExpirada } from '@/api/session'

const BASE_URL = import.meta.env.VITE_API_BASE_URL ?? '/api/v1'

/** Cliente principal: lleva el Authorization y reintenta tras refrescar. */
export const http: AxiosInstance = axios.create({
  baseURL: BASE_URL,
  headers: { Accept: 'application/json' },
})

/** Cliente sin interceptores, para /auth (login, register, refresh, logout). */
export const httpAuth: AxiosInstance = axios.create({
  baseURL: BASE_URL,
  headers: { Accept: 'application/json' },
})

// --- Request: adjunta el access token -------------------------------------

http.interceptors.request.use((config: InternalAxiosRequestConfig) => {
  const token = getAccessToken()
  if (token) {
    config.headers = AxiosHeaders.from(config.headers)
    config.headers.set('Authorization', `Bearer ${token}`)
  }
  return config
})

// --- Response: refresca el token una vez ante un 401 ----------------------

interface RetriableConfig extends AxiosRequestConfig {
  _reintentado?: boolean
}

let refrescando: Promise<string> | null = null

async function refrescarToken(): Promise<string> {
  const refreshToken = getRefreshToken()
  if (!refreshToken) throw new Error('No hay refresh token')

  // El refresh es rotativo: guardamos el par nuevo y descartamos el anterior.
  const { data } = await httpAuth.post<{ accessToken: string; refreshToken: string }>(
    '/auth/refresh',
    { refreshToken },
  )
  setTokens({ accessToken: data.accessToken, refreshToken: data.refreshToken })
  return data.accessToken
}

http.interceptors.response.use(
  (response) => response,
  async (error: AxiosError<ProblemDetail>) => {
    const original = error.config as (RetriableConfig & InternalAxiosRequestConfig) | undefined
    const status = error.response?.status

    const esRefresh = original?.url?.includes('/auth/refresh')

    if (status === 401 && original && !original._reintentado && !esRefresh && getRefreshToken()) {
      original._reintentado = true
      try {
        refrescando ??= refrescarToken().finally(() => {
          refrescando = null
        })
        const nuevoToken = await refrescando
        original.headers = AxiosHeaders.from(original.headers)
        original.headers.set('Authorization', `Bearer ${nuevoToken}`)
        return http(original)
      } catch {
        notificarSesionExpirada()
      }
    }

    return Promise.reject(error)
  },
)

// --- Utilidades de error --------------------------------------------------

export interface ErrorApi {
  status: number
  title: string
  detail: string
  /** Errores de validacion por campo, si el backend los envio. */
  errores?: Record<string, string>
  problem?: ProblemDetail
}

/** Normaliza cualquier error de axios a una forma unica para la UI. */
export function normalizarError(error: unknown): ErrorApi {
  if (error instanceof AxiosError) {
    const status = error.response?.status ?? 0
    // Con responseType 'blob' el body de error no viene parseado.
    const raw = error.response?.data
    const problem = raw && typeof raw === 'object' ? (raw as ProblemDetail) : undefined

    // El backend concatena los errores de validacion en `detail`
    // ("campo: mensaje; campo2: mensaje2"), no en un mapa `errors`.
    const errores =
      status === 400 && typeof problem?.detail === 'string'
        ? erroresDesdeDetail(problem.detail)
        : problem?.errors
          ? Object.fromEntries(
              Object.entries(problem.errors).map(([k, v]) => [
                k,
                Array.isArray(v) ? v.join(' ') : v,
              ]),
            )
          : undefined

    let detail = problem?.detail
    if (!detail) {
      if (error.code === 'ERR_NETWORK')
        detail = 'No se pudo conectar con el servidor. ¿El backend está corriendo en :8080?'
      else if (status === 401) detail = 'Tu sesión expiró o no estás autenticado.'
      else if (status === 403) detail = 'No tienes permiso para esta acción.'
      else detail = error.message
    }

    return {
      status,
      title: problem?.title ?? tituloPorStatus(status) ?? 'Error',
      detail,
      errores,
      problem,
    }
  }
  return {
    status: 0,
    title: 'Error',
    detail: error instanceof Error ? error.message : String(error),
  }
}

function tituloPorStatus(status: number): string | undefined {
  const map: Record<number, string> = {
    400: 'Datos inválidos',
    401: 'Sesión inválida',
    403: 'Sin permiso',
    404: 'No encontrado',
    409: 'Conflicto',
    500: 'Error del servidor',
  }
  return map[status]
}

/** "password: el tamaño...; email: debe ser..." → { password: "...", email: "..." } */
function erroresDesdeDetail(detail: string): Record<string, string> | undefined {
  const partes = detail.split(';').map((p) => p.trim())
  const out: Record<string, string> = {}
  for (const parte of partes) {
    const m = /^([a-zA-Z][\w.]*)\s*:\s*(.+)$/.exec(parte)
    if (m?.[1] && m[2]) out[m[1]] = m[2]
  }
  return Object.keys(out).length ? out : undefined
}
