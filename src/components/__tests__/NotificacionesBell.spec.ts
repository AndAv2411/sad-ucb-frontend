import { describe, expect, it, vi } from 'vitest'
import { flushPromises, mount } from '@vue/test-utils'
import { createMemoryHistory, createRouter } from 'vue-router'
import { defineComponent, h, ref } from 'vue'
import PrimeVue from 'primevue/config'
import NotificacionesBell from '@/components/NotificacionesBell.vue'

/**
 * La campana abre y cierra las notificaciones: fuera de la página lleva a
 * ellas, y estando ya ahí devuelve al panel (pedido del usuario, 2026-09-16).
 */
vi.mock('@/composables/useNotificaciones', () => ({ useContadorNoLeidas: () => ref(3) }))

const Vacio = defineComponent({ render: () => h('div') })

async function montarEn(ruta: string) {
  const router = createRouter({
    history: createMemoryHistory(),
    routes: [
      { path: '/dashboard', name: 'dashboard', component: Vacio },
      { path: '/notificaciones', name: 'notificaciones', component: Vacio },
      { path: '/proyectos', name: 'proyectos', component: Vacio },
    ],
  })
  await router.push(ruta)
  await router.isReady()
  const w = mount(NotificacionesBell, { global: { plugins: [router, PrimeVue] } })
  return { w, router }
}

describe('NotificacionesBell', () => {
  it('desde otra página lleva a notificaciones', async () => {
    const { w, router } = await montarEn('/proyectos')
    expect(w.get('button').attributes('aria-label')).toBe('Notificaciones')

    await w.get('button').trigger('click')
    await flushPromises()

    expect(router.currentRoute.value.name).toBe('notificaciones')
  })

  it('estando en notificaciones, vuelve al panel', async () => {
    const { w, router } = await montarEn('/notificaciones')
    expect(w.get('button').attributes('aria-label')).toBe('Cerrar notificaciones y volver al panel')

    await w.get('button').trigger('click')
    await flushPromises()

    expect(router.currentRoute.value.name).toBe('dashboard')
  })
})
