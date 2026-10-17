import { describe, expect, it, vi } from 'vitest'

/**
 * Cliente de autenticación: solo lo que tiene un contrato fácil de romper.
 *
 * `POST /auth/logout` lee el access token del header `Authorization` y
 * **ignora el cuerpo**. Desde el scaffolding se mandaba `{ refreshToken }` en el cuerpo,
 * el backend respondía 401 y el store se lo tragaba: cerrar sesión no revocaba
 * nada. El test del store no podía verlo porque mockea este módulo entero.
 */
type Respuesta = Promise<{ data: unknown }>

const post = vi.fn<(url: string, body?: unknown, config?: unknown) => Respuesta>()
const postConSesion = vi.fn<(url: string, body?: unknown) => Respuesta>()

vi.mock('@/api/http', () => ({
  httpAuth: { post: (...a: [string, unknown?, unknown?]) => post(...a) },
  http: { post: (...a: [string, unknown?]) => postConSesion(...a) },
}))

const { logout, loginConGoogle, registrarConGoogle, definirPassword } = await import('@/api/auth')

describe('api/auth', () => {
  it('logout manda el access token en el header Authorization', async () => {
    post.mockResolvedValue({ data: null })
    await logout('acc-123')
    expect(post).toHaveBeenCalledWith('/auth/logout', null, {
      headers: { Authorization: 'Bearer acc-123' },
    })
  })

  /**
   * Entrar y registrarse con Google van **sin sesión** (`httpAuth`): un 401 ahí es "Google no confirmó tu identidad",
   * no una sesión vencida, y no tiene que disparar el refresco ni el aviso de sesión expirada.
   */
  it('entrar con Google manda el ID token, sin sesión', async () => {
    post.mockResolvedValue({ data: { accessToken: 'a', refreshToken: 'r', tokenType: 'Bearer' } })
    const tokens = await loginConGoogle('id-token')
    expect(post).toHaveBeenCalledWith('/auth/google', { credential: 'id-token' })
    expect(tokens.accessToken).toBe('a')
  })

  it('crear la cuenta con Google reenvía el mismo ID token con el nombre confirmado', async () => {
    post.mockResolvedValue({ data: { accessToken: 'a', refreshToken: 'r', tokenType: 'Bearer' } })
    await registrarConGoogle('id-token', 'Ana Pérez')
    expect(post).toHaveBeenCalledWith('/auth/google/registro', {
      credential: 'id-token',
      nombre: 'Ana Pérez',
    })
  })

  // Definir la contraseña sí va con sesión: es sobre la cuenta autenticada.
  it('definir la contraseña va con sesión, con la confirmación de Google', async () => {
    postConSesion.mockResolvedValue({ data: null })
    await definirPassword({ credential: 'id-token', passwordNueva: 'nueva12345' })
    expect(postConSesion).toHaveBeenCalledWith('/auth/definir-password', {
      credential: 'id-token',
      passwordNueva: 'nueva12345',
    })
  })
})
