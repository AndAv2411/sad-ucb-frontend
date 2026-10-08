import { beforeEach, describe, expect, it, vi } from 'vitest'
import { ref } from 'vue'
import { flushPromises, mount } from '@vue/test-utils'
import type { DocumentoDiccionario, EstadoBaseIa } from '@/api/diccionario'

/**
 * El estado de la base de la IA en el diccionario (2026-10-08). Lo que se fija: los dos avisos que antes no se veían
 * (vacía y desactualizada), y que «Reindexar toda la base» pasa por cada documento con fragmentos, sigue aunque uno
 * falle y dice cuál y por qué.
 */
const estado = ref<EstadoBaseIa | undefined>(undefined)
const conError = ref(false)
const incorporar = vi.fn<(id: number) => Promise<unknown>>()
const invalidar = vi.fn<(filtro: unknown) => Promise<void>>()

vi.mock('@/composables/useDiccionario', () => ({
  CLAVE_DICCIONARIO: ['diccionario'],
  useEstadoBaseIa: () => ({ data: estado, isPending: ref(false), isError: conError }),
}))
vi.mock('@/api/diccionario', () => ({ incorporarAIa: (id: number) => incorporar(id) }))
vi.mock('@tanstack/vue-query', async (original) => ({
  ...(await original<typeof import('@tanstack/vue-query')>()),
  useQueryClient: () => ({ invalidateQueries: (f: unknown) => invalidar(f) }),
}))
vi.mock('@/lib/toast', () => ({ toastExito: vi.fn<() => void>() }))

const EstadoBaseIaVue = (await import('@/components/diccionario/EstadoBaseIa.vue')).default

const doc = (id: number, nombre: string, estadoIa: DocumentoDiccionario['estadoIa'], fragmentosIa: number | null) =>
  ({ id, nombre, estadoIa, fragmentosIa }) as DocumentoDiccionario

beforeEach(() => {
  estado.value = { documentos: 2, fragmentos: 400, desactualizados: 0, modeloEmbeddings: 'm' }
  conError.value = false
  incorporar.mockReset().mockResolvedValue({})
  invalidar.mockReset().mockResolvedValue()
})

describe('EstadoBaseIa', () => {
  it('dice cuánto hay, y avisa cuando está vacía o tiene fragmentos de otro modelo', async () => {
    const w = mount(EstadoBaseIaVue, { props: { documentos: [] } })
    expect(w.find('[data-testid="resumen-base"]').text()).toBe('2 documentos · 400 fragmentos')
    expect(w.find('[data-testid="base-vacia"]').exists()).toBe(false)

    estado.value = { documentos: 0, fragmentos: 0, desactualizados: 12, modeloEmbeddings: 'm' }
    await flushPromises()
    expect(w.find('[data-testid="base-vacia"]').text()).toContain('la IA sugiere igual')
    expect(w.find('[data-testid="base-desactualizada"]').text()).toContain('Hay 12 fragmentos de otro modelo')
  })

  it('si la IA no está, lo dice', () => {
    conError.value = true
    const w = mount(EstadoBaseIaVue, { props: { documentos: [] } })
    expect(w.find('[data-testid="base-sin-estado"]').text()).toContain('no está disponible')
  })

  it('reindexar pasa por cada documento con fragmentos, sigue aunque uno falle y dice cuál', async () => {
    const { AxiosError } = await import('axios')
    incorporar.mockImplementation(async (id) => {
      if (id === 2)
        throw new AxiosError('400', 'ERR_BAD_REQUEST', undefined, undefined, {
          status: 400,
          data: { title: 'Archivo inválido', detail: 'El PDF está dañado o no se puede leer.' },
        } as never)
      return {}
    })
    const documentos = [
      doc(1, 'NIA 315', 'INDEXADO', 336),
      doc(2, 'NIA 320', 'ERROR', 62),
      doc(3, 'Plantilla MPA', null, null),
      doc(4, 'NIA 500', 'INDEXADO', 173),
    ]
    const w = mount(EstadoBaseIaVue, { props: { documentos } })
    await w.find('[data-testid="reindexar-base"]').trigger('click')
    await flushPromises()
    expect(incorporar.mock.calls.map(([id]) => id)).toEqual([1, 2, 4])
    expect(w.find('[data-testid="reindexado-fallidos"]').text()).toContain('NIA 320: El PDF está dañado')
    expect(invalidar).toHaveBeenCalledWith({ queryKey: ['diccionario'] })
  })

  it('sin documentos con fragmentos no ofrece reindexar', () => {
    const w = mount(EstadoBaseIaVue, { props: { documentos: [doc(3, 'Plantilla', null, null)] } })
    expect(w.find('[data-testid="reindexar-base"]').exists()).toBe(false)
  })
})
