import { beforeEach, describe, expect, it } from 'vitest'
import { flushPromises, mount } from '@vue/test-utils'
import { createMemoryHistory, createRouter, type Router } from 'vue-router'
import { defineComponent, h } from 'vue'
import { createPinia, setActivePinia } from 'pinia'
import AppLayout from '@/layouts/AppLayout.vue'
import BlankLayout from '@/layouts/BlankLayout.vue'

/**
 * Transición entre rutas de los layouts.
 *
 * REGRESIÓN de un bug real reportado por el usuario: al hacer clic en "Nuevo
 * proyecto" desde el panel, el área de contenido quedaba EN BLANCO, y seguía en
 * blanco al volver al panel. Sin ningún error en consola.
 *
 * Causa: `<Transition mode="out-in">` espera a que termine la animación de
 * salida para montar la vista entrante, y para eso necesita UN ÚNICO ELEMENTO
 * raíz al que engancharse. Todas las vistas de la app devuelven varias raíces
 * (`PageHeader` + contenido), o sea un fragment: sin elemento, el evento de fin
 * de transición no llega nunca, la vista entrante no se monta y `<main>` queda
 * con un comentario vacío. Vue lo avisa con "Component inside <Transition>
 * renders non-element root node that cannot be animated".
 *
 * ── Qué prueban estos tests y qué NO ──────────────────────────────────────
 *
 * El bloqueo en sí NO se puede reproducir acá, por dos motivos: Vue Test Utils
 * reemplaza `<Transition>` por un stub (`<transition-stub>`), así que la lógica
 * real de `out-in` ni siquiera corre; y aunque corriera, en jsdom no hay
 * transiciones CSS, con lo cual la salida terminaría al instante. Se comprobó
 * revirtiendo el arreglo: un test de comportamiento seguía en verde. Reproducir
 * el bloqueo exige un navegador de verdad con el CSS de `.ruta-leave-active`.
 *
 * Entonces lo que se verifica es la INVARIANTE ESTRUCTURAL de la que depende
 * todo: que la transición reciba UN ÚNICO elemento hijo. Eso sí se rompe si
 * alguien quita el `<div>` envolvente (pasarían a ser dos: el `h1` y el `p`
 * sueltos de la vista), que es exactamente la regresión que interesa evitar.
 * Las vistas del test tienen DOS raíces a propósito, como las reales.
 */

/** Vistas con dos raíces, como todas las reales de la app. */
const VistaA = defineComponent({
  name: 'VistaA',
  render: () => [h('h1', 'titulo A'), h('p', 'contenido de A')],
})
const VistaB = defineComponent({
  name: 'VistaB',
  render: () => [h('h1', 'titulo B'), h('p', 'contenido de B')],
})

const Vacio = defineComponent({ render: () => h('div') })

function crearRouter(): Router {
  return createRouter({
    history: createMemoryHistory(),
    routes: [
      { path: '/a', name: 'a', component: VistaA, meta: { publica: true } },
      { path: '/b', name: 'b', component: VistaB, meta: { publica: true } },
      // El navbar de AppLayout tiene RouterLink a estas rutas con nombre: si no
      // existen, `useLink` falla al resolverlas y el layout no llega a montarse.
      { path: '/dashboard', name: 'dashboard', component: Vacio },
      { path: '/proyectos', name: 'proyectos', component: Vacio },
      { path: '/diccionario', name: 'diccionario', component: Vacio },
      { path: '/usuarios', name: 'usuarios', component: Vacio },
    ],
  })
}

/** `NotificacionesBell` y `BusquedaRapida` disparan queries y no aportan nada a lo que se prueba acá. */
const stubs = { NotificacionesBell: true, BusquedaRapida: true }

beforeEach(() => {
  setActivePinia(createPinia())
})

/**
 * Comprueba la invariante sobre el `<transition-stub>` que deja Vue Test Utils:
 * un único elemento hijo, y que ese elemento sea el que contiene las varias
 * raíces de la vista.
 */
function esperarUnaSolaRaiz(transicion: Element) {
  expect(transicion.children).toHaveLength(1)
  expect(transicion.children[0]!.children.length).toBeGreaterThan(1)
}

describe('transición entre rutas', () => {
  it('AppLayout envuelve la vista en un único elemento para la transición', async () => {
    const router = crearRouter()
    await router.push('/a')
    await router.isReady()

    const w = mount(AppLayout, { global: { plugins: [router], stubs } })
    await flushPromises()

    esperarUnaSolaRaiz(w.find('main').element.children[0]!)
    expect(w.text()).toContain('contenido de A')
  })

  it('BlankLayout envuelve la vista igual que AppLayout', async () => {
    const router = crearRouter()
    await router.push('/a')
    await router.isReady()

    const w = mount(BlankLayout, { global: { plugins: [router], stubs } })
    await flushPromises()

    // La transición es el segundo hijo de la tarjeta: el primero es el
    // encabezado "SAD-UCB".
    esperarUnaSolaRaiz(w.find('.w-full.max-w-md').element.children[1]!)
    expect(w.text()).toContain('contenido de A')
  })

  /**
   * Complemento del anterior: la navegación del lado del cliente (la que hace
   * el usuario al hacer clic) tiene que cambiar el contenido y no dejar restos
   * de la vista anterior. En jsdom esto pasaba incluso con el bug, pero cubre
   * el resto de la mecánica: el `:key` por ruta y el desmontaje de la saliente.
   */
  it('al navegar se reemplaza el contenido de la vista', async () => {
    const router = crearRouter()
    await router.push('/a')
    await router.isReady()

    const w = mount(AppLayout, { global: { plugins: [router], stubs } })
    await flushPromises()

    await router.push('/b')
    await flushPromises()

    expect(w.text()).toContain('contenido de B')
    expect(w.text()).not.toContain('contenido de A')

    // Y volver atrás sigue funcionando (el usuario reportó que, una vez en
    // blanco, volver al panel tampoco lo arreglaba).
    await router.push('/a')
    await flushPromises()
    expect(w.text()).toContain('contenido de A')
  })
})
