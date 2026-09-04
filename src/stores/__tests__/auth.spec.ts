import { beforeEach, describe, expect, it, vi } from 'vitest'
import { createPinia, setActivePinia } from 'pinia'
import { useAuthStore } from '@/stores/auth'
import * as authApi from '@/api/auth'
import * as session from '@/api/session'
import type { UsuarioActual } from '@/api/auth'

vi.mock('@/api/auth')

const USUARIO: UsuarioActual = {
  id: 7,
  nombre: 'Ana',
  email: 'ana@ucb.edu.bo',
  rolSistema: 'USUARIO',
  activo: true,
}
const TOKENS = { accessToken: 'acc', refreshToken: 'ref', tokenType: 'Bearer' }

beforeEach(() => {
  setActivePinia(createPinia())
  localStorage.clear()
  vi.mocked(authApi.login).mockResolvedValue(TOKENS)
  vi.mocked(authApi.refresh).mockResolvedValue(TOKENS)
  vi.mocked(authApi.register).mockResolvedValue(USUARIO)
  vi.mocked(authApi.me).mockResolvedValue(USUARIO)
  vi.mocked(authApi.logout).mockResolvedValue(undefined)
})

describe('stores/auth', () => {
  it('login guarda los tokens y carga el perfil con /me', async () => {
    const store = useAuthStore()
    await store.login('ana@ucb.edu.bo', 'secreta12')

    expect(session.getAccessToken()).toBe('acc')
    expect(authApi.me).toHaveBeenCalledOnce()
    expect(store.usuario).toEqual(USUARIO)
  })

  it('`autenticado` pasa a true al iniciar sesión (regresión: computed reactivo)', async () => {
    const store = useAuthStore()
    // Se lee antes de loguear: el computed queda evaluado en false.
    expect(store.autenticado).toBe(false)

    await store.login('ana@ucb.edu.bo', 'secreta12')

    // Debe recalcularse — el bug era que haySesion() (no reactivo) cortaba el &&.
    expect(store.autenticado).toBe(true)
  })

  it('register NO auto-loguea: llama a register y luego a login', async () => {
    const store = useAuthStore()
    await store.register('Ana', 'ana@ucb.edu.bo', 'secreta12')

    expect(authApi.register).toHaveBeenCalledWith({
      nombre: 'Ana',
      email: 'ana@ucb.edu.bo',
      password: 'secreta12',
    })
    expect(authApi.login).toHaveBeenCalledOnce()
    expect(store.autenticado).toBe(true)
  })

  it('esSuperadmin refleja el rol de sistema', async () => {
    vi.mocked(authApi.me).mockResolvedValueOnce({ ...USUARIO, rolSistema: 'SUPERADMIN' })
    const store = useAuthStore()
    await store.login('admin@ucb.edu.bo', 'admin123')
    expect(store.esSuperadmin).toBe(true)
  })

  it('logout revoca el refresh token y limpia la sesión', async () => {
    const store = useAuthStore()
    await store.login('ana@ucb.edu.bo', 'secreta12')

    await store.logout()

    expect(authApi.logout).toHaveBeenCalledWith('ref')
    expect(store.usuario).toBeNull()
    expect(session.haySesion()).toBe(false)
  })

  it('restaurar rehidrata el perfil si hay tokens pero no usuario', async () => {
    session.setTokens({ accessToken: 'acc', refreshToken: 'ref' })
    const store = useAuthStore()
    expect(store.usuario).toBeNull()

    await store.restaurar()

    expect(store.usuario).toEqual(USUARIO)
  })

  it('restaurar limpia la sesión si /me falla', async () => {
    session.setTokens({ accessToken: 'x', refreshToken: 'y' })
    vi.mocked(authApi.me).mockRejectedValueOnce(new Error('401'))
    const store = useAuthStore()

    await store.restaurar()

    expect(store.usuario).toBeNull()
    expect(session.haySesion()).toBe(false)
  })

  it('la expiración de sesión limpia el usuario y marca sesionExpiro', async () => {
    const store = useAuthStore()
    await store.login('ana@ucb.edu.bo', 'secreta12')

    session.notificarSesionExpirada()

    expect(store.usuario).toBeNull()
    expect(store.sesionExpiro).toBe(true)
  })
})
