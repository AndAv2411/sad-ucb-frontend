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

vi.mock('@/api/http', () => ({
  httpAuth: { post: (...a: [string, unknown?, unknown?]) => post(...a) },
  http: {},
}))

const { logout } = await import('@/api/auth')

describe('api/auth', () => {
  it('logout manda el access token en el header Authorization', async () => {
    post.mockResolvedValue({ data: null })
    await logout('acc-123')
    expect(post).toHaveBeenCalledWith('/auth/logout', null, {
      headers: { Authorization: 'Bearer acc-123' },
    })
  })
})
