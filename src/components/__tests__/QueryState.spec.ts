import { describe, expect, it, vi } from 'vitest'
import { mount } from '@vue/test-utils'
import { ref } from 'vue'
import type { UseQueryReturnType } from '@tanstack/vue-query'
import QueryState from '@/components/QueryState.vue'

/**
 * Fabrica un objeto con la forma mínima de `useQuery` que usa `<QueryState>`
 * (props como refs). Se castea porque no vale la pena reproducir las ~20
 * propiedades del tipo real de TanStack Query en un test.
 */
function fakeQuery(overrides: Record<string, unknown> = {}) {
  return {
    isPending: ref(false),
    isError: ref(false),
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
  it('muestra el spinner mientras isPending', () => {
    const w = mount(QueryState, {
      props: { query: fakeQuery({ isPending: ref(true) }) },
      slots,
    })
    expect(w.findComponent({ name: 'ProgressSpinner' }).exists()).toBe(true)
    expect(w.find('.ok').exists()).toBe(false)
  })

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

  it('renderiza el slot default con los datos', () => {
    const w = mount(QueryState, {
      props: { query: fakeQuery({ data: ref({ nombre: 'Proyecto 1' }) }) },
      slots,
    })
    expect(w.find('.ok').text()).toBe('Proyecto 1')
  })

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
