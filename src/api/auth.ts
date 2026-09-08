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

export interface CambiarPasswordRequest {
  passwordActual: string
  passwordNueva: string
}

/**
 * Cambia la contraseña de **la cuenta autenticada**; el id sale del token, no
 * de un parámetro. No es un endpoint de administración: un SUPERADMIN no puede
 * cambiar la de otra persona por acá (ni por ninguna otra, hoy).
 *
 * Responde `204`. Errores: **401** si la contraseña actual no coincide, **400**
 * si la nueva no cumple la política o es igual a la actual.
 *
 * **Efecto colateral importante:** invalida **todas** las sesiones del usuario,
 * incluida la que hace la llamada — verificado el 2026-09-08: el access token
 * usado para cambiarla queda inservible en el acto. Quien la llame tiene que
 * volver a iniciar sesión enseguida, o el usuario quedará fuera de la app.
 */
export function cambiarPassword(body: CambiarPasswordRequest) {
  return http.post('/auth/cambiar-password', body).then(() => undefined)
}
