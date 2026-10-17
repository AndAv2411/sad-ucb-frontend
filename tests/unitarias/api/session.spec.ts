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

/**
 * Almacenamiento de los tokens JWT en `localStorage`.
 *
 * Módulo chico pero crítico: de él dependen el interceptor de axios, el guard
 * del router y el store de sesión. Un token mal guardado o mal borrado se
 * traduce en "no puedo entrar" o, peor, en seguir pareciendo logueado sin serlo.
 */
describe('api/session', () => {
  /** Contrato básico: lo que se guarda es lo que se lee, con las claves correctas. */
  it('guarda y lee el par de tokens', () => {
    setTokens({ accessToken: 'acc', refreshToken: 'ref' })
    expect(getAccessToken()).toBe('acc')
    expect(getRefreshToken()).toBe('ref')
  })

  /**
   * Hacen falta LOS DOS tokens para considerar que hay sesión: con solo el
   * access, en cuanto expire (30 min) no habría forma de renovarlo y la app
   * quedaría en un limbo. El test recorre los tres estados posibles.
   */
  it('haySesion es true solo con ambos tokens', () => {
    expect(haySesion()).toBe(false)
    localStorage.setItem('sad_ucb.access_token', 'acc')
    expect(haySesion()).toBe(false)
    localStorage.setItem('sad_ucb.refresh_token', 'ref')
    expect(haySesion()).toBe(true)
  })

  /** Al cerrar sesión no puede quedar ningún resto: si sobrevive uno, `haySesion` mentiría. */
  it('clearTokens borra ambos', () => {
    setTokens({ accessToken: 'a', refreshToken: 'r' })
    clearTokens()
    expect(getAccessToken()).toBeNull()
    expect(getRefreshToken()).toBeNull()
    expect(haySesion()).toBe(false)
  })

  /**
   * El puente entre el interceptor de axios (que detecta la expiración) y el
   * store de Pinia (que redirige al login). Se usa un callback porque este
   * módulo no puede importar el store sin crear un ciclo de imports.
   */
  it('notificarSesionExpirada limpia tokens y ejecuta el callback registrado', () => {
    setTokens({ accessToken: 'a', refreshToken: 'r' })
    const cb = vi.fn<() => void>()
    registrarOnSesionExpirada(cb)

    notificarSesionExpirada()

    expect(haySesion()).toBe(false)
    expect(cb).toHaveBeenCalledOnce()
  })
})
