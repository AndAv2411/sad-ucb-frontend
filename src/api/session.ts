/**
 * Almacenamiento de los tokens JWT.
 *
 * El backend usa access token (30 min) + refresh token (7 dias) con ROTACION:
 * cada /auth/refresh invalida el refresh usado y devuelve uno nuevo. Nunca hay
 * que reusar un refresh ya canjeado. Ver CLAUDE.md.
 *
 * Este modulo es deliberadamente chico y sin dependencias para poder usarse
 * desde el interceptor de axios sin ciclos de importacion con el store de Pinia.
 */

const ACCESS_KEY = 'sad_ucb.access_token'
const REFRESH_KEY = 'sad_ucb.refresh_token'

export interface TokenPair {
  accessToken: string
  refreshToken: string
}

export function getAccessToken(): string | null {
  return localStorage.getItem(ACCESS_KEY)
}

export function getRefreshToken(): string | null {
  return localStorage.getItem(REFRESH_KEY)
}

export function setTokens(pair: TokenPair): void {
  localStorage.setItem(ACCESS_KEY, pair.accessToken)
  localStorage.setItem(REFRESH_KEY, pair.refreshToken)
}

export function clearTokens(): void {
  localStorage.removeItem(ACCESS_KEY)
  localStorage.removeItem(REFRESH_KEY)
}

export function haySesion(): boolean {
  return !!getAccessToken() && !!getRefreshToken()
}

/**
 * Callback que el store de auth registra para reaccionar cuando el refresh
 * falla de forma irrecuperable (redirigir a login, limpiar estado, etc.).
 */
let onSesionExpirada: (() => void) | null = null

export function registrarOnSesionExpirada(cb: () => void): void {
  onSesionExpirada = cb
}

export function notificarSesionExpirada(): void {
  clearTokens()
  onSesionExpirada?.()
}

/**
 * El id del usuario que dice el access token (el `sub` del JWT), o `null` si no se puede leer. **No verifica nada**:
 * solo sirve para saber si los tokens guardados son de otra persona; la validez la decide el backend.
 */
export function usuarioDelToken(token: string | null): string | null {
  const payload = token?.split('.')[1]
  if (!payload) return null
  try {
    const json = atob(payload.replace(/-/g, '+').replace(/_/g, '/'))
    const sub = (JSON.parse(json) as { sub?: unknown }).sub
    return typeof sub === 'string' ? sub : null
  } catch {
    return null
  }
}

/**
 * Lo que otra pestaña hace con los tokens (revisión del 2026-11-29). Los tokens viven en `localStorage`, compartido
 * entre pestañas, pero el perfil y la caché no: sin esto, si en una pestaña se cerraba la sesión y entraba otra
 * persona, las demás seguían mostrando el nombre, los permisos y los datos de la primera con los tokens de la segunda.
 * El evento `storage` llega solo a las **otras** pestañas, nunca a la que escribió.
 */
let onCambioEnOtraPestana: (() => void) | null = null
let escuchandoOtrasPestanas = false

export function registrarOnCambioEnOtraPestana(cb: () => void): void {
  onCambioEnOtraPestana = cb
  if (escuchandoOtrasPestanas || typeof window === 'undefined') return
  escuchandoOtrasPestanas = true
  window.addEventListener('storage', (evento) => {
    // `key` es null cuando la otra pestaña vació todo el almacenamiento.
    if (evento.key !== null && evento.key !== ACCESS_KEY && evento.key !== REFRESH_KEY) return
    onCambioEnOtraPestana?.()
  })
}
