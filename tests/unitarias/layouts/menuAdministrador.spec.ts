import { beforeEach, describe, expect, it } from 'vitest'
import { flushPromises, mount } from '@vue/test-utils'
import { createMemoryHistory, createRouter } from 'vue-router'
import { defineComponent, h } from 'vue'
import { createPinia, setActivePinia } from 'pinia'
import AppLayout from '@/layouts/AppLayout.vue'
import { useAuthStore } from '@/stores/auth'

/**
 * El menú de arriba (2026-10-08): el administrador tiene «Preguntas» (el banco de preguntas de la 3.1); los demás, no.
 * Con sus seis ítems, debajo de 1280 px van solo los íconos, con el nombre en `aria-label` (en las pruebas,
 * `matchMedia` responde que no, como en una tableta).
 */
const Vacio = defineComponent({ render: () => h('div') })
const router = createRouter({
  history: createMemoryHistory(),
  routes: ['dashboard', 'proyectos', 'diccionario', 'usuarios', 'auditoria', 'banco-preguntas', 'sistema'].map((name) => ({
    path: `/${name}`,
    name,
    component: Vacio,
  })),
})
const stubs = { NotificacionesBell: true, BusquedaRapida: true }

async function montarComo(rolSistema: 'ADMINISTRADOR' | 'USUARIO') {
  const auth = useAuthStore()
  auth.usuario = { id: 1, nombre: 'Ana', email: 'ana@ucb.edu.bo', rolSistema } as never
  await router.push('/dashboard')
  await router.isReady()
  const w = mount(AppLayout, { global: { plugins: [router], stubs } })
  await flushPromises()
  return w
}

beforeEach(() => {
  setActivePinia(createPinia())
})

describe('menú de arriba', () => {
  it('el administrador tiene el banco de preguntas, compacto y con nombres accesibles', async () => {
    const w = await montarComo('ADMINISTRADOR')
    const enlaces = w.findAll('header nav a')
    expect(enlaces.map((a) => a.attributes('aria-label'))).toEqual([
      'Panel',
      'Proyectos',
      'Diccionario',
      'Usuarios',
      'Bitácora',
      'Preguntas',
      'Sistema',
    ])
    expect(enlaces[5]!.attributes('href')).toBe('/banco-preguntas')
    expect(enlaces[5]!.find('span').classes()).toContain('hidden')
    // «Estado del sistema» (V66), también solo para el administrador.
    expect(enlaces[6]!.attributes('href')).toBe('/sistema')
  })

  it('los demás no lo tienen, y su menú no cambia', async () => {
    const w = await montarComo('USUARIO')
    const enlaces = w.findAll('header nav a')
    expect(enlaces.map((a) => a.text())).toEqual(['Panel', 'Proyectos', 'Diccionario'])
    expect(enlaces[0]!.attributes('aria-label')).toBeUndefined()
    expect(enlaces[0]!.find('span').classes()).not.toContain('hidden')
  })
})
