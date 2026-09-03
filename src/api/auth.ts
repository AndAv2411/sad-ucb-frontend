import { httpAuth, http } from '@/api/http'
import type { RolSistema } from '@/types/domain'

/**
 * Endpoints de autenticacion y perfil.
 *
 * Los shapes de request/response estan basados en CLAUDE.md y HANDOFF.md.
 * Confirmar contra http://localhost:8080/v3/api-docs cuando el backend este
 * corriendo (algunos nombres de campo pueden diferir).
 */

export interface UsuarioActual {
  id: number
  nombre: string
  email: string
  rolSistema: RolSistema
  activo: boolean
}

export interface LoginRequest {
  email: string
  password: string
}

export interface RegisterRequest {
  nombre: string
  email: string
  password: string
}

/** Respuesta de /auth/login y /auth/refresh. NO trae el usuario — hay que pedir /auth/me. */
export interface TokenResponse {
  accessToken: string
  refreshToken: string
  tokenType: string
}

export function login(body: LoginRequest) {
  return httpAuth.post<TokenResponse>('/auth/login', body).then((r) => r.data)
}

/**
 * Registro. Devuelve `UsuarioResponse` y **NO** loguea automáticamente
 * (no hay tokens en la respuesta) — para dejar la sesión iniciada, llamar
 * `login()` después con las mismas credenciales.
 */
export function register(body: RegisterRequest) {
  return httpAuth.post<UsuarioActual>('/auth/register', body).then((r) => r.data)
}

export function refresh(refreshToken: string) {
  return httpAuth.post<TokenResponse>('/auth/refresh', { refreshToken }).then((r) => r.data)
}

export function logout(refreshToken: string) {
  return httpAuth.post('/auth/logout', { refreshToken }).then(() => undefined)
}

export function me() {
  return http.get<UsuarioActual>('/auth/me').then((r) => r.data)
}
