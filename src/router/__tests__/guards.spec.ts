import { beforeEach, describe, expect, it, vi } from 'vitest'
import { createPinia, setActivePinia } from 'pinia'
import router from '@/router'
import * as session from '@/api/session'
import { useAuthStore } from '@/stores/auth'
import type { UsuarioActual } from '@/api/auth'

const USUARIO: UsuarioActual = {
  id: 1,
  nombre: 'Test',
  email: 't@ucb.edu.bo',
  rolSistema: 'USUARIO',
  activo: true,
}

function loguear(rol: 'USUARIO' | 'SUPERADMIN' = 'USUARIO') {
  session.setTokens({ accessToken: 'a', refreshToken: 'r' })
  useAuthStore().usuario = { ...USUARIO, rolSistema: rol }
}

beforeEach(async () => {
  setActivePinia(createPinia())
  localStorage.clear()
  vi.restoreAllMocks()
  // Punto de partida conocido: sin sesión, en login.
  await router.replace({ name: 'login' }).catch(() => {})
})

describe('guard de sesión del router', () => {
  it('redirige a login cuando se entra a una ruta protegida sin sesión', async () => {
    await router.push({ name: 'dashboard' })
    expect(router.currentRoute.value.name).toBe('login')
    expect(router.currentRoute.value.query.redirect).toBe('/dashboard')
  })

  it('deja pasar a una ruta protegida con sesión', async () => {
    loguear()
    await router.push({ name: 'dashboard' })
    expect(router.currentRoute.value.name).toBe('dashboard')
  })

  it('bloquea rutas soloSuperadmin para un USUARIO normal', async () => {
    loguear('USUARIO')
    await router.push({ name: 'usuarios' })
    expect(router.currentRoute.value.name).toBe('dashboard')
  })

  it('permite rutas soloSuperadmin a un SUPERADMIN', async () => {
    loguear('SUPERADMIN')
    await router.push({ name: 'usuarios' })
    expect(router.currentRoute.value.name).toBe('usuarios')
  })

  it('saca de login a un usuario ya autenticado', async () => {
    loguear()
    await router.push({ name: 'dashboard' })
    await router.push({ name: 'login' })
    expect(router.currentRoute.value.name).toBe('dashboard')
  })
})
