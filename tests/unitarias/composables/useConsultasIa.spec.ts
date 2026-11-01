import { beforeEach, describe, expect, it, vi } from 'vitest'
import { defineComponent, h } from 'vue'
import { flushPromises, mount } from '@vue/test-utils'
import { QueryClient, VueQueryPlugin } from '@tanstack/vue-query'
import type { UsoConsultasIa } from '@/api/fases'

const pedir = vi.fn<(faseId: number) => Promise<UsoConsultasIa>>()
vi.mock('@/api/fases', () => ({ getUsoConsultasIa: (faseId: number) => pedir(faseId) }))

const { useUsoConsultasIa } = await import('@/composables/useConsultasIa')

function montar() {
  let api!: ReturnType<typeof useUsoConsultasIa>
  const Prueba = defineComponent({
    setup() {
      api = useUsoConsultasIa(5)
      return () => h('div')
    },
  })
  const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  mount(Prueba, { global: { plugins: [[VueQueryPlugin, { queryClient }]] } })
  return api
}

describe('useUsoConsultasIa', () => {
  beforeEach(() => pedir.mockReset())

  it('pide el uso de la sub-fase y no marca agotadas si quedan', async () => {
    pedir.mockResolvedValue({ usadas: 3, limite: 10, restantes: 7 })
    const api = montar()
    await flushPromises()
    expect(pedir).toHaveBeenCalledWith(5)
    expect(api.agotadas.value).toBe(false)
  })

  it('marca agotadas cuando no quedan', async () => {
    pedir.mockResolvedValue({ usadas: 10, limite: 10, restantes: 0 })
    const api = montar()
    await flushPromises()
    expect(api.agotadas.value).toBe(true)
  })

  it('sin límite nunca están agotadas, aunque restantes sea 0', async () => {
    pedir.mockResolvedValue({ usadas: 40, limite: 0, restantes: 0 })
    const api = montar()
    await flushPromises()
    expect(api.agotadas.value).toBe(false)
  })

  it('refrescar vuelve a pedir el uso', async () => {
    pedir.mockResolvedValue({ usadas: 3, limite: 10, restantes: 7 })
    const api = montar()
    await flushPromises()
    pedir.mockResolvedValue({ usadas: 4, limite: 10, restantes: 6 })
    await api.refrescar()
    await flushPromises()
    expect(pedir).toHaveBeenCalledTimes(2)
    expect(api.uso.value?.restantes).toBe(6)
  })
})
