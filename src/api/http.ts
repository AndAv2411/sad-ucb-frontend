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

/**
 * Cuánto se espera antes de dar una petición por perdida.
 *
 * Axios **no trae timeout por defecto**: una petición que nunca responde deja
 * el spinner girando para siempre, sin mensaje ni forma de salir salvo recargar
 * la página. Poner un tope convierte ese cuelgue mudo en un error que se puede
 * mostrar y reintentar.
 *
 * 30 segundos es holgado a propósito. En local el backend contesta en
 * milisegundos, pero está pensado para dos casos peores reales: la red del
 * campus, y el **arranque en frío de Cloud Run** —escala a cero y Spring Boot
 * tarda en levantar—, donde la primera petición del día puede irse a varios
 * segundos. Un tope corto convertiría eso en un error falso.
 */
export const TIMEOUT_MS = 30_000

/**
 * Tope para subir y bajar archivos. Las evidencias llegan hasta 25 MB y en una
 * conexión lenta eso no entra en 30 segundos ni de cerca; cortar a la mitad una
 * subida que iba bien es peor que esperar.
 */
export const TIMEOUT_ARCHIVOS_MS = 5 * 60_000

/**
 * Tope para incorporar un documento a la base de la IA. El backend espera a que
 * el servicio de IA termine de indexar dentro de la misma petición, con su
 * propio tope de 5 minutos (`sad-ucb.ia.timeout-respuesta`). Este va un minuto
 * más largo a propósito: así, si alguien corta, es el backend, y llega su 503
 * con el documento ya marcado en `ERROR`, en vez de un timeout del navegador
 * que no dice en qué quedó.
 */
export const TIMEOUT_IA_MS = 6 * 60_000

/**
 * Con el backend detrás de un túnel de ngrok (la prueba piloto del 2026-10-19, en la PC del autor), el plan gratuito
 * contesta a los navegadores con una página de aviso en lugar de la API, salvo que la petición traiga esta cabecera.
 * Solo se manda en ese caso; el backend la admite en su CORS.
 */
export const CABECERAS_DEL_TUNEL: Record<string, string> = /\.ngrok(-free)?\.(app|dev|io)\b/.test(BASE_URL)
  ? { 'ngrok-skip-browser-warning': '1' }
  : {}

/** Cliente principal: lleva el Authorization y reintenta tras refrescar. */
export const http: AxiosInstance = axios.create({
  baseURL: BASE_URL,
  headers: { Accept: 'application/json', ...CABECERAS_DEL_TUNEL },
  timeout: TIMEOUT_MS,
})

/** Cliente sin interceptores, para /auth (login, register, refresh, logout). */
export const httpAuth: AxiosInstance = axios.create({
  baseURL: BASE_URL,
  headers: { Accept: 'application/json', ...CABECERAS_DEL_TUNEL },
  timeout: TIMEOUT_MS,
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

  try {
    // El refresh es rotativo: guardamos el par nuevo y descartamos el anterior.
    const { data } = await httpAuth.post<{ accessToken: string; refreshToken: string }>(
      '/auth/refresh',
      { refreshToken },
    )
    setTokens({ accessToken: data.accessToken, refreshToken: data.refreshToken })
    return data.accessToken
  } catch (e) {
    // Dos pestañas pueden canjear el mismo refresh a la vez (revisión del 2026-11-29): el backend acepta uno y rechaza
    // el otro. Si mientras tanto la otra pestaña ya guardó un par nuevo, la sesión sigue viva: se usa ese, en vez de
    // cerrarla y borrarle a la otra pestaña los tokens que acaba de recibir.
    const actual = getRefreshToken()
    const acceso = getAccessToken()
    if (actual && actual !== refreshToken && acceso) return acceso
    throw e
  }
}

/** El status de un error de axios (o de algo con su forma), si lo trae. */
function statusDe(error: unknown): number | undefined {
  return (error as { response?: { status?: number } } | null)?.response?.status
}

/**
 * ¿El refresh falló porque el servidor dice que la sesión ya no vale (401/403), o porque no hay refresh guardado?
 * Un corte de red, un timeout o un 5xx no dicen nada sobre la sesión (el mismo criterio que `restaurar()` del store):
 * cerrarla ahí borraba tokens válidos, por ejemplo con un parpadeo del túnel de ngrok en el piloto.
 */
function refreshRechazado(error: unknown): boolean {
  const status = statusDe(error)
  if (status === undefined) return !(error as { isAxiosError?: boolean } | null)?.isAxiosError
  return status === 401 || status === 403
}

http.interceptors.response.use(
  (response) => response,
  async (error: AxiosError<ProblemDetail>) => {
    const original = error.config as (RetriableConfig & InternalAxiosRequestConfig) | undefined
    const status = error.response?.status

    const esRefresh = original?.url?.includes('/auth/refresh')

    if (status === 401 && original && !original._reintentado && !esRefresh && getRefreshToken()) {
      original._reintentado = true
      original.headers = AxiosHeaders.from(original.headers)
      // Si el token guardado ya no es el que llevó esta petición, alguien lo renovó mientras viajaba (otra petición de
      // esta pestaña u otra pestaña): basta con repetirla con el nuevo, sin gastar otro refresh.
      const vigente = getAccessToken()
      if (vigente && original.headers.get('Authorization') !== `Bearer ${vigente}`) {
        original.headers.set('Authorization', `Bearer ${vigente}`)
        return http(original)
      }
      try {
        refrescando ??= refrescarToken().finally(() => {
          refrescando = null
        })
        const nuevoToken = await refrescando
        original.headers.set('Authorization', `Bearer ${nuevoToken}`)
        return http(original)
      } catch (e) {
        // Solo se cierra la sesión si de verdad ya no vale; ante una falla de red se rechaza la petición original y los
        // tokens quedan, para que la siguiente vuelva a intentar.
        if (refreshRechazado(e)) notificarSesionExpirada()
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
  /**
   * La referencia del error en el backend (V66), solo en los 5xx que la traen: el mensaje ya la incluye, para que el
   * usuario se la pueda dar a quien administre el sistema y este la encuentre en «Estado del sistema».
   */
  referencia?: string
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

    // Los mensajes que arma el cliente son **deliberadamente genéricos**: nada
    // de puertos, nombres de servicios ni textos crudos de axios. Quien usa la
    // app no necesita saber cómo está armada por dentro, y quien la sondea no
    // debería poder enterarse mirando los errores. El detalle técnico va a la
    // consola, y solo en desarrollo — ver `pistaDesarrollo`.
    let detail = problem?.detail
    if (!detail) {
      if (error.code === 'ERR_NETWORK') {
        detail =
          'No se pudo conectar con el servidor. Revisa tu conexión e inténtalo de nuevo en unos minutos.'
        pistaDesarrollo(`sin conexión con la API en ${BASE_URL} (¿está levantado el backend?)`)
      }
      // Axios marca el timeout así; su `message` es "timeout of 30000ms
      // exceeded", en inglés y sin decirle nada útil a nadie.
      else if (esTimeout(error))
        detail = 'El servidor tardó demasiado en responder. Inténtalo de nuevo en unos minutos.'
      else if (status === 401) detail = 'Tu sesión expiró o no estás autenticado.'
      else if (status === 403) detail = 'No tienes permiso para esta acción.'
      else {
        // Antes se mostraba `error.message` tal cual ("Request failed with
        // status code 502"): en inglés y con detalle técnico.
        detail = 'Ocurrió un error inesperado. Inténtalo de nuevo en unos minutos.'
        pistaDesarrollo(error.message)
      }
    }

    const referencia =
      status >= 500 && typeof problem?.referencia === 'string' ? problem.referencia : undefined
    if (referencia) detail = `${detail} Código de referencia: ${referencia}.`

    return {
      status,
      title: problem?.title ?? tituloPorStatus(status) ?? (esTimeout(error) ? 'Sin respuesta' : 'Error'),
      detail,
      errores,
      problem,
      ...(referencia ? { referencia } : {}),
    }
  }
  return {
    status: 0,
    title: 'Error',
    detail: error instanceof Error ? error.message : String(error),
  }
}

/**
 * Deja el detalle técnico de un error en la consola, **solo en desarrollo**.
 *
 * Los mensajes que ve el usuario son genéricos a propósito, pero para quien
 * desarrolla "no se pudo conectar" sin más es poco: la causa más común en local
 * es simplemente haberse olvidado de levantar el backend. En el build de
 * producción `import.meta.env.DEV` es `false` y esto no deja rastro; en los
 * tests se calla para no ensuciar la salida.
 */
function pistaDesarrollo(mensaje: string): void {
  if (import.meta.env.DEV && import.meta.env.MODE !== 'test') console.warn(`[http] ${mensaje}`)
}

/**
 * ¿El error es por haberse agotado el tiempo de espera?
 *
 * Axios usa `ECONNABORTED` en el navegador y `ETIMEDOUT` en Node (los tests),
 * así que se contemplan los dos: si no, el mismo error se vería distinto según
 * dónde corra.
 */
function esTimeout(error: AxiosError): boolean {
  return error.code === 'ECONNABORTED' || error.code === 'ETIMEDOUT'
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
