import { beforeEach, describe, expect, it, vi } from 'vitest'
import { flushPromises, mount } from '@vue/test-utils'
import { reactive } from 'vue'
import { createMemoryHistory, createRouter } from 'vue-router'
import type { UsuarioActual } from '@/api/auth'

/**
 * El aviso de «tu cuenta solo entra con Google» (2026-09-30). Lo que se fija: sale solo a quien no tiene contraseña, no
 * en el perfil (que ya tiene la tarjeta), lleva al perfil, y «Ahora no» lo oculta por la sesión.
 */
const auth = reactive<{ usuario: UsuarioActual | null }>({ usuario: null })
vi.mock('@/stores/auth', () => ({ useAuthStore: () => auth }))

const AvisoPasswordGoogle = (await import('@/components/perfil/AvisoPasswordGoogle.vue')).default

const Vacia = { template: '<div />' }

function usuario(campos: Partial<UsuarioActual>): UsuarioActual {
  return {
    id: 1,
    nombre: 'Ana',
    email: 'ana@gmail.com',
    rolSistema: 'USUARIO',
    activo: true,
    passwordTemporal: false,
    tienePassword: false,
    vinculadoConGoogle: true,
    ...campos,
  }
}

async function montar(ruta = '/') {
  const router = createRouter({
    history: createMemoryHistory(),
    routes: [
      { path: '/', name: 'dashboard', component: Vacia },
      { path: '/perfil', name: 'perfil', component: Vacia },
    ],
  })
  await router.push(ruta)
  const w = mount(AvisoPasswordGoogle, { global: { plugins: [router] } })
  await flushPromises()
  return { w, router }
}

const aviso = '[data-testid="aviso-password-google"]'

beforeEach(() => {
  sessionStorage.clear()
  auth.usuario = usuario({})
})

describe('AvisoPasswordGoogle', () => {
  it('a quien entra solo con Google le pide definir una contraseña', async () => {
    const { w } = await montar()
    expect(w.find(aviso).text()).toContain('Tu cuenta solo entra con Google')
  })

  it('no sale si la cuenta ya tiene contraseña, aunque esté vinculada a Google', async () => {
    auth.usuario = usuario({ tienePassword: true, vinculadoConGoogle: true })
    const { w } = await montar()
    expect(w.find(aviso).exists()).toBe(false)
  })

  // Depende del estado: en cuanto la contraseña existe (el perfil se refresca al definirla), se va solo.
  it('desaparece en cuanto la cuenta tiene contraseña', async () => {
    const { w } = await montar()
    auth.usuario = usuario({ tienePassword: true })
    await flushPromises()
    expect(w.find(aviso).exists()).toBe(false)
  })

  it('no sale en el perfil, que ya tiene la tarjeta para definirla', async () => {
    const { w } = await montar('/perfil')
    expect(w.find(aviso).exists()).toBe(false)
  })

  it('"Ir a mi perfil" lleva al perfil', async () => {
    const { w, router } = await montar()
    await w.find('[data-testid="aviso-password-ir-perfil"]').trigger('click')
    await flushPromises()
    expect(router.currentRoute.value.name).toBe('perfil')
  })

  it('"Ahora no" lo oculta por el resto de la sesión', async () => {
    const { w } = await montar()
    await w.find('[data-testid="aviso-password-ahora-no"]').trigger('click')
    expect(w.find(aviso).exists()).toBe(false)

    const otra = await montar()
    expect(otra.w.find(aviso).exists()).toBe(false)
  })
})
