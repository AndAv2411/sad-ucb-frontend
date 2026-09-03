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
