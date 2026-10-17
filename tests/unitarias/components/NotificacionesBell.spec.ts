import { describe, expect, it, vi } from 'vitest'
import { flushPromises, mount } from '@vue/test-utils'
import { createRouter, createWebHistory } from 'vue-router'
import { defineComponent, h, ref } from 'vue'
import PrimeVue from 'primevue/config'
import NotificacionesBell from '@/components/NotificacionesBell.vue'

/**
 * La campana abre y cierra las notificaciones: fuera de la página lleva a
 * ellas, y estando ahí devuelve a la página de la que se vino (pedido del
 * usuario, 2026-09-16), o al panel si no hay una página anterior de la app.
 */
/** El aviso de «llegó una nueva» se guarda para dispararlo a mano desde el test (2026-10-02). */
let avisarLlegada: () => void = () => {}
vi.mock('@/composables/useNotificaciones', () => ({
  useContadorNoLeidas: () => ref(3),
  useAlLlegarNotificacion: (alLlegar: () => void) => {
    avisarLlegada = alLlegar
  },
}))

const Vacio = defineComponent({ render: () => h('div') })

/**
 * Con el historial del navegador (jsdom lo implementa) y no el de memoria: la
 * campana lee `history.state.back`, que solo el primero guarda — y es el que
 * usa la aplicación.
 *
 * La primera ruta entra con `replace`, como una carga directa por URL (sin
 * página anterior); las siguientes, con `push`, como navegación dentro de la app.
 */
async function montarEn(primera: string, ...siguientes: string[]) {
  window.history.replaceState(null, '', '/')
  const router = createRouter({
    history: createWebHistory(),
    routes: [
      { path: '/', component: Vacio },
      { path: '/dashboard', name: 'dashboard', component: Vacio },
      { path: '/notificaciones', name: 'notificaciones', component: Vacio },
      { path: '/proyectos/:id', name: 'proyecto-detalle', component: Vacio },
      { path: '/auth/login', name: 'login', component: Vacio },
    ],
  })
  await router.replace(primera)
  for (const ruta of siguientes) await router.push(ruta)
  await router.isReady()
  const w = mount(NotificacionesBell, { global: { plugins: [router, PrimeVue] } })
  return { w, router }
}

/**
 * `router.back()` llega por el evento `popstate`, que jsdom despacha en una
 * tarea aparte: se espera a que la ruta cambie (con tope, para que un test que
 * espera que *no* vuelva atrás no quede colgado).
 */
async function pulsar(w: Awaited<ReturnType<typeof montarEn>>['w']) {
  const router = w.vm.$router
  const antes = router.currentRoute.value.fullPath
  await w.get('button').trigger('click')
  for (let i = 0; i < 20 && router.currentRoute.value.fullPath === antes; i++) {
    await new Promise((r) => setTimeout(r, 10))
    await flushPromises()
  }
}

describe('NotificacionesBell', () => {
  it('desde otra página lleva a notificaciones', async () => {
    const { w, router } = await montarEn('/proyectos/7')
    expect(w.get('button').attributes('aria-label')).toBe('Notificaciones')

    await pulsar(w)

    expect(router.currentRoute.value.name).toBe('notificaciones')
  })

  it('al cerrarla vuelve a la página de la que se vino', async () => {
    const { w, router } = await montarEn('/proyectos/7')
    await pulsar(w)
    expect(router.currentRoute.value.name).toBe('notificaciones')
    expect(w.get('button').attributes('aria-label')).toBe('Cerrar notificaciones')

    await pulsar(w)

    expect(router.currentRoute.value.fullPath).toBe('/proyectos/7')
  })

  it('entrando directo por URL, sin página anterior, va al panel', async () => {
    const { w, router } = await montarEn('/notificaciones')

    await pulsar(w)

    expect(router.currentRoute.value.name).toBe('dashboard')
  })

  /** Tras iniciar sesión, "atrás" sería el login: no es un lugar al que volver. */
  it('si lo anterior es el login, va al panel', async () => {
    const { w, router } = await montarEn('/auth/login', '/notificaciones')

    await pulsar(w)

    expect(router.currentRoute.value.name).toBe('dashboard')
  })

  /** Cuando llega una notificación nueva la campana se sacude una vez, y la clase se retira al terminar (2026-10-02). */
  it('se sacude al llegar una notificación nueva', async () => {
    const { w } = await montarEn('/dashboard')
    const campana = () => w.get('[data-testid="campana"]')
    expect(campana().classes()).not.toContain('campana-sonando')

    avisarLlegada()
    await flushPromises()
    expect(campana().classes()).toContain('campana-sonando')

    await campana().trigger('animationend')
    expect(campana().classes()).not.toContain('campana-sonando')
  })
})
