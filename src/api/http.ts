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
    const problem = error.response?.data as ProblemDetail | undefined
    const errores: Record<string, string> | undefined = problem?.errors
      ? Object.fromEntries(
          Object.entries(problem.errors).map(([k, v]) => [k, Array.isArray(v) ? v.join(' ') : v]),
        )
      : undefined
    return {
      status: error.response?.status ?? 0,
      title: problem?.title ?? error.message ?? 'Error',
      detail:
        problem?.detail ??
        (error.code === 'ERR_NETWORK'
          ? 'No se pudo conectar con el servidor. ¿El backend está corriendo en :8080?'
          : error.message),
      errores,
      problem,
    }
  }
  return { status: 0, title: 'Error', detail: String(error) }
}
