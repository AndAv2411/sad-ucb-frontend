import { beforeEach, describe, expect, it, vi } from 'vitest'
import { createPinia, setActivePinia } from 'pinia'
import router from '@/router'
import * as session from '@/api/session'
import { useAuthStore } from '@/stores/auth'
import type { UsuarioActual } from '@/api/auth'

/**
 * Guard de navegación (`router.beforeEach`).
 *
 * Es el control de acceso del lado del cliente: decide a qué pantalla puede
 * llegar cada usuario. No reemplaza a la seguridad del backend (que igual
 * responde 401/403), pero es lo que evita que alguien vea una pantalla que no
 * le corresponde o que un no autenticado quede mirando errores.
 *
 * Se usa el router REAL de la app, no uno de mentira: así el test también
 * verifica que las rutas estén declaradas con el `meta` correcto.
 *
 * **Por qué el timeout ampliado:** al navegar de verdad, el router carga los
 * componentes de ruta con importaciones dinámicas, y Vite tiene que
 * transformarlos en ese momento. Con la máquina ocupada —el backend, el
 * servidor de desarrollo y un navegador headless a la vez— eso supera los
 * 5 s por defecto de Vitest y estos tests fallaban por tiempo, no por lógica
 * (pasaban al correrlos solos). Un guard realmente roto sigue fallando rápido:
 * lo hace por aserción, no por timeout.
 */
const USUARIO: UsuarioActual = {
  id: 1,
  nombre: 'Test',
  email: 't@ucb.edu.bo',
  rolSistema: 'USUARIO',
  activo: true,
  passwordTemporal: false,
  tienePassword: true,
  vinculadoConGoogle: false,
}

function loguear(rol: 'USUARIO' | 'ADMINISTRADOR' = 'USUARIO') {
  session.setTokens({ accessToken: 'a', refreshToken: 'r' })
  useAuthStore().usuario = { ...USUARIO, rolSistema: rol }
}

/** Sesión de alguien a quien le restablecieron la contraseña y todavía no definió la suya. */
function loguearConPasswordTemporal() {
  session.setTokens({ accessToken: 'a', refreshToken: 'r' })
  useAuthStore().usuario = { ...USUARIO, passwordTemporal: true }
}

beforeEach(async () => {
  setActivePinia(createPinia())
  localStorage.clear()
  vi.restoreAllMocks()
  // Punto de partida conocido: sin sesión, en login.
  await router.replace({ name: 'login' }).catch(() => {})
})

describe('guard de sesión del router', { timeout: 20_000 }, () => {
  /**
   * Además de bloquear, guarda a dónde quería ir el usuario en `?redirect=`.
   * Eso es lo que permite devolverlo a esa misma pantalla después del login en
   * vez de dejarlo siempre en el panel.
   */
  it('redirige a login cuando se entra a una ruta protegida sin sesión', async () => {
    await router.push({ name: 'dashboard' })
    expect(router.currentRoute.value.name).toBe('login')
    expect(router.currentRoute.value.query.redirect).toBe('/dashboard')
  })

  /** El caso positivo: con sesión, el guard no debe estorbar. */
  it('deja pasar a una ruta protegida con sesión', async () => {
    loguear()
    await router.push({ name: 'dashboard' })
    expect(router.currentRoute.value.name).toBe('dashboard')
  })

  /**
   * `meta.soloAdministrador` — gestión de usuarios es exclusiva del rol de sistema
   * ADMINISTRADOR (el backend responde 403 al resto). Se redirige al panel en vez
   * de mostrar una pantalla que fallaría entera.
   */
  it('bloquea rutas soloAdministrador para un USUARIO normal', async () => {
    loguear('USUARIO')
    await router.push({ name: 'usuarios' })
    expect(router.currentRoute.value.name).toBe('dashboard')
  })

  /** Contraparte del anterior: el guard no debe bloquear a quien sí tiene el rol. */
  it('permite rutas soloAdministrador a un ADMINISTRADOR', async () => {
    loguear('ADMINISTRADOR')
    await router.push({ name: 'usuarios' })
    expect(router.currentRoute.value.name).toBe('usuarios')
  })

  /**
   * Con sesión abierta, login y registro no tienen sentido: se rebota al panel.
   *
   * Ojo con el `push` a dashboard primero: vue-router ignora un `push` a la
   * ruta en la que YA estás, y `beforeEach` deja la sesión parada en login. Sin
   * ese salto intermedio el guard nunca correría y el test pasaría en falso.
   */
  it('saca de login a un usuario ya autenticado', async () => {
    loguear()
    await router.push({ name: 'dashboard' })
    await router.push({ name: 'login' })
    expect(router.currentRoute.value.name).toBe('dashboard')
  })
})

/**
 * Candado de contraseña temporal: quien entró con la contraseña que le generó un
 * administrador no puede ir a ninguna pantalla hasta definir una propia. Espeja
 * lo que el backend ya aplica (403 en todo salvo perfil, cambio de contraseña y
 * cierre de sesión).
 *
 * Las cuatro mitades se prueban por separado porque cada una falla distinto: una
 * de menos deja la pantalla huérfana, otra produce un **bucle de redirección**
 * que rompe la aplicación entera, y la última dejaría a alguien encerrado sin
 * poder ni siquiera cerrar sesión.
 */
describe('guard de contraseña temporal', { timeout: 20_000 }, () => {
  it('manda a definir-password desde cualquier ruta privada', async () => {
    loguearConPasswordTemporal()
    await router.push({ name: 'proyectos' })
    expect(router.currentRoute.value.name).toBe('definir-password')
  })

  /** Sin excluir la propia ruta, el guard se redirige a sí mismo para siempre. */
  it('no se redirige a sí misma', async () => {
    loguearConPasswordTemporal()
    await router.push({ name: 'definir-password' })
    expect(router.currentRoute.value.name).toBe('definir-password')
  })

  /**
   * La salida de emergencia, para quien anotó mal la contraseña y no puede
   * avanzar. **Es cerrar sesión, no navegar al login**: con sesión abierta el
   * guard preexistente rebota el login al panel, y desde ahí este guard lo
   * devolvería acá. Por eso el botón de la pantalla llama a `logout()` primero;
   * recién sin sesión el login queda alcanzable.
   */
  it('deja salir cerrando sesión', async () => {
    loguearConPasswordTemporal()
    await router.push({ name: 'definir-password' })

    useAuthStore().limpiar()
    await router.push({ name: 'login' })

    expect(router.currentRoute.value.name).toBe('login')
  })

  /** La otra mitad: sin esto la pantalla queda alcanzable a mano cuando ya no aplica. */
  it('rebota al panel a quien ya definió su contraseña', async () => {
    loguear()
    await router.push({ name: 'definir-password' })
    expect(router.currentRoute.value.name).toBe('dashboard')
  })
})
