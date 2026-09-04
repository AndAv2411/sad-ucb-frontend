import { describe, expect, it, vi } from 'vitest'
import {
  clearTokens,
  getAccessToken,
  getRefreshToken,
  haySesion,
  notificarSesionExpirada,
  registrarOnSesionExpirada,
  setTokens,
} from '@/api/session'

describe('api/session', () => {
  it('guarda y lee el par de tokens', () => {
    setTokens({ accessToken: 'acc', refreshToken: 'ref' })
    expect(getAccessToken()).toBe('acc')
    expect(getRefreshToken()).toBe('ref')
  })

  it('haySesion es true solo con ambos tokens', () => {
    expect(haySesion()).toBe(false)
    localStorage.setItem('sad_ucb.access_token', 'acc')
    expect(haySesion()).toBe(false)
    localStorage.setItem('sad_ucb.refresh_token', 'ref')
    expect(haySesion()).toBe(true)
  })

  it('clearTokens borra ambos', () => {
    setTokens({ accessToken: 'a', refreshToken: 'r' })
    clearTokens()
    expect(getAccessToken()).toBeNull()
    expect(getRefreshToken()).toBeNull()
    expect(haySesion()).toBe(false)
  })

  it('notificarSesionExpirada limpia tokens y ejecuta el callback registrado', () => {
    setTokens({ accessToken: 'a', refreshToken: 'r' })
    const cb = vi.fn<() => void>()
    registrarOnSesionExpirada(cb)

    notificarSesionExpirada()

    expect(haySesion()).toBe(false)
    expect(cb).toHaveBeenCalledOnce()
  })
})
