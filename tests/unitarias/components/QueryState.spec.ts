import { describe, expect, it, vi } from 'vitest'
import { mount } from '@vue/test-utils'
import { ref } from 'vue'
import type { UseQueryReturnType } from '@tanstack/vue-query'
import QueryState from '@/components/QueryState.vue'

/**
 * `<QueryState>` envuelve el resultado de un `useQuery` y decide qué mostrar:
 * spinner, mensaje de error, estado vacío o los datos.
 *
 * Existe para no repetir ese `v-if/v-else-if` en cada vista. Como toda la app
 * pasa por él, un bug acá se ve en todas las pantallas a la vez — por ejemplo,
 * un spinner que nunca se va o datos que se intentan renderizar antes de llegar.
 */

/**
 * Fabrica un objeto con la forma mínima de `useQuery` que usa `<QueryState>`
 * (props como refs). Se castea porque no vale la pena reproducir las ~20
 * propiedades del tipo real de TanStack Query en un test.
 */
function fakeQuery(overrides: Record<string, unknown> = {}) {
  return {
    isPending: ref(false),
    isError: ref(false),
    // `isFetching` la usa el botón "Reintentar" de `<ErrorDeCarga>` para
    // mostrarse cargando mientras repite la petición. Un `useQuery` de verdad
    // siempre la trae; este doble se olvidaba de ella y el test reventaba al
    // renderizar el error — el doble incompleto, no el componente.
    isFetching: ref(false),
    error: ref<unknown>(null),
    data: ref<unknown>(undefined),
    refetch: vi.fn<() => void>(),
    ...overrides,
  } as unknown as UseQueryReturnType<unknown, unknown>
}

const slots = {
  default: `<template #default="{ data }"><p class="ok">{{ data.nombre }}</p></template>`,
  empty: `<template #empty><p class="vacio">nada</p></template>`,
}

describe('QueryState', () => {
  /**
   * Mientras carga NO debe renderizarse el slot con los datos: en ese momento
   * `data` es `undefined` y la vista reventaría al leer sus propiedades. Por eso
   * se comprueba también que `.ok` no exista.
   */
  it('muestra el spinner mientras isPending', () => {
    const w = mount(QueryState, {
      props: { query: fakeQuery({ isPending: ref(true) }) },
      slots,
    })
    expect(w.findComponent({ name: 'ProgressSpinner' }).exists()).toBe(true)
    expect(w.find('.ok').exists()).toBe(false)
  })

  /**
   * Ante un error no alcanza con avisar: hay que dar salida. El botón llama al
   * `refetch` de TanStack Query, así el usuario se recupera de un corte de red
   * sin recargar la página entera.
   */
  it('muestra el mensaje de error con botón de reintento', async () => {
    const query = fakeQuery({
      isError: ref(true),
      error: ref({ message: 'boom' }),
    })
    const w = mount(QueryState, { props: { query }, slots })
    expect(w.text()).toContain('Reintentar')
    await w.find('button').trigger('click')
    expect(query.refetch).toHaveBeenCalled()
  })

  /** El camino feliz: los datos llegan al slot como prop, ya cargados. */
  it('renderiza el slot default con los datos', () => {
    const w = mount(QueryState, {
      props: { query: fakeQuery({ data: ref({ nombre: 'Proyecto 1' }) }) },
      slots,
    })
    expect(w.find('.ok').text()).toBe('Proyecto 1')
  })

  /**
   * "Vacío" no lo puede adivinar el componente: para una lista es `length === 0`,
   * para un objeto puede ser otra cosa. Por eso la vista pasa un predicado
   * `vacio`. Una respuesta exitosa pero sin resultados merece un mensaje propio,
   * no una tabla en blanco que parece un error.
   */
  it('usa el slot empty cuando `vacio` devuelve true', () => {
    const w = mount(QueryState, {
      props: {
        query: fakeQuery({ data: ref({ items: [] }) }),
        vacio: (d: unknown) => (d as { items: unknown[] }).items.length === 0,
      },
      slots,
    })
    expect(w.find('.vacio').exists()).toBe(true)
    expect(w.find('.ok').exists()).toBe(false)
  })
})
