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
  /**
   * `true` si la contraseña vigente es la que un administrador generó al
   * restablecerla. Mientras lo sea, el backend responde 403 en todo salvo este
   * endpoint, `cambiarPassword` y `logout`, así que el guard del router manda a
   * `/definir-password` y no deja ir a ninguna otra pantalla.
   */
  passwordTemporal: boolean
  /**
   * Cómo entra la cuenta (2026-09-30): con contraseña, con Google o con las dos. Una cuenta creada con Google no tiene
   * contraseña: el perfil le ofrece definir una (confirmando con Google) en vez de cambiarla.
   */
  tienePassword: boolean
  vinculadoConGoogle: boolean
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

/**
 * Entrar con Google: se manda el ID token que devolvió el botón y vuelve el mismo par de tokens que `login`.
 *
 * Si no hay cuenta para ese correo responde **404** con `title: "Cuenta no registrada"` y `email`/`nombre` en el cuerpo:
 * no es un fallo, es la señal para preguntar antes de crearla (`registrarConGoogle`). Otros: **409** «Cuenta existente»
 * (hay una cuenta con ese correo que no se vincula sola), **401** (token inválido o cuenta desactivada), **403** dominio
 * no admitido, **503** Google no configurado o sin respuesta.
 */
export function loginConGoogle(credential: string) {
  return httpAuth.post<TokenResponse>('/auth/google', { credential }).then((r) => r.data)
}

/**
 * Crea la cuenta con Google después de que la persona confirmó. Se reenvía el mismo `credential` (dura una hora), así
 * que no hace falta guardar nada entre las dos llamadas. Si la cuenta ya existía, entra a ella.
 */
export function registrarConGoogle(credential: string, nombre: string) {
  return httpAuth
    .post<TokenResponse>('/auth/google/registro', { credential, nombre })
    .then((r) => r.data)
}

export function refresh(refreshToken: string) {
  return httpAuth.post<TokenResponse>('/auth/refresh', { refreshToken }).then((r) => r.data)
}

/**
 * Revoca el **access token** en el servidor. El backend lo lee del header
 * `Authorization`, no del cuerpo, y sin él responde 401.
 *
 * Hasta el 2026-09-16 se mandaba `{ refreshToken }` en el cuerpo: el backend
 * respondía 401 siempre, el store se lo tragaba y cerrar sesión **no revocaba
 * nada** aunque en pantalla pareciera funcionar. Apareció en el ensayo del
 * ciclo completo contra el backend real; los tests del store no podían verlo
 * porque mockean este módulo.
 *
 * Va por `httpAuth` y no por `http` para que un 401 (access token ya vencido)
 * no dispare el refresco ni el aviso de sesión expirada en plena salida.
 *
 * Desde el 2026-09-21 el backend revoca **el par completo** (el access y el
 * refresh de ese mismo par) sin que haga falta mandar el refresh token.
 */
export function logout(accessToken: string) {
  return httpAuth
    .post('/auth/logout', null, { headers: { Authorization: `Bearer ${accessToken}` } })
    .then(() => undefined)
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
 * de un parámetro. No es un endpoint de administración: un ADMINISTRADOR no
 * puede cambiar la de otra persona por acá — para eso está
 * `resetearPassword` en `api/usuarios.ts`, que es otra cosa (genera una
 * temporal y obliga a cambiarla).
 *
 * Es además **la única forma de levantar la marca de contraseña temporal**: si
 * un administrador restableció esta contraseña, la cuenta recibe 403 en el
 * resto de la API hasta que se llame acá, con la temporal como `passwordActual`.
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

export interface DefinirPasswordRequest {
  /** Un ID token de Google **recién** sacado (hasta 10 minutos) y de la misma cuenta vinculada. */
  credential: string
  passwordNueva: string
}

/**
 * Para una cuenta que solo entra con Google: agregarle una contraseña. En lugar de la contraseña actual, que no existe,
 * se confirma con Google en el momento; estar logueado no alcanza. **No** cierra las demás sesiones (no se cambió
 * ninguna credencial, se agregó una). Errores: **401** si la confirmación no es de esa cuenta o no es reciente, **409**
 * si la cuenta ya tiene contraseña.
 */
export function definirPassword(body: DefinirPasswordRequest) {
  return http.post('/auth/definir-password', body).then(() => undefined)
}
