import { describe, expect, it, vi } from 'vitest'
import { mount } from '@vue/test-utils'
import { ref } from 'vue'
import PrimeVue from 'primevue/config'
import ErrorDeCarga from '@/components/ErrorDeCarga.vue'

/**
 * `<ErrorDeCarga>` es el error de carga de **toda** la aplicación: lo usan
 * `QueryState` y los quince componentes que antes escribían su propio
 * `<Message severity="error">` sin salida.
 *
 * Lo que hay que proteger es justamente lo que faltaba: que siempre haya un
 * botón para reintentar y que ese botón repita la petición de verdad.
 */

function consultaRota(overrides: Record<string, unknown> = {}) {
  return {
    error: ref<unknown>(new Error('se cayó la red')),
    isFetching: ref(false),
    refetch: vi.fn(),
    ...overrides,
  }
}

const montar = (props: Record<string, unknown>) =>
  mount(ErrorDeCarga, { props, global: { plugins: [PrimeVue] } })

describe('ErrorDeCarga', () => {
  it('siempre ofrece reintentar', () => {
    const w = montar({ consulta: consultaRota() })
    expect(w.text()).toContain('Reintentar')
  })

  it('el botón repite la petición', async () => {
    const consulta = consultaRota()
    const w = montar({ consulta })

    await w.find('button').trigger('click')

    expect(consulta.refetch).toHaveBeenCalledOnce()
  })

  it('usa el mensaje propio de la pantalla cuando se le da uno', () => {
    const w = montar({ consulta: consultaRota(), mensaje: 'No se pudo cargar el mapa de calor.' })
    expect(w.text()).toContain('No se pudo cargar el mapa de calor.')
  })

  /** Sin mensaje propio, se muestra lo que dijo el servidor. */
  it('cae en el mensaje del servidor si la pantalla no da uno', () => {
    const w = montar({ consulta: consultaRota() })
    expect(w.text()).toContain('se cayó la red')
  })

  it('marca el botón como cargando mientras se reintenta', () => {
    const w = montar({ consulta: consultaRota({ isFetching: ref(true) }) })
    expect(w.find('button').classes()).toContain('p-button-loading')
  })
})
