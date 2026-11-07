import { describe, expect, it, vi } from 'vitest'
import { ref } from 'vue'
import { mount } from '@vue/test-utils'

/**
 * Sub-fase 1.1 — Entorno externo, después de pasar sus campos de texto a la
 * constante `CAMPOS` recorrida con `v-for` (2026-09-19).
 *
 * El refactor abre un fallo que el ojo no ve: un `id` repetido por error en el
 * array haría que dos `<Textarea>` compartan modelo, y lo escrito en uno
 * aparecería también en el otro. Por eso cada campo se llena con un valor
 * distinto y se comprueba que viaja en SU clave.
 *
 * Se mockean los composables porque lo que se prueba es el formulario, no la ida
 * y vuelta con la API.
 */

const guardarEntorno = vi.fn<(body: unknown) => Promise<unknown>>().mockResolvedValue({})

const query = (data: unknown) => ({
  data: ref(data),
  isPending: ref(false),
  isError: ref(false),
  isFetching: ref(false),
  error: ref(null),
  refetch: vi.fn<() => void>(),
})

vi.mock('@/composables/useEntornoExterno', () => ({
  useEntornoExterno: () =>
    query({
      sectorEconomico: null,
      marcoRegulatorio: null,
      marcoNormativo: null,
      factoresEconomicosActuales: null,
      objetivosEstrategias: null,
      competidores: [],
      version: null,
    }),
  useGuardarEntornoExterno: () => ({ mutateAsync: guardarEntorno, isPending: ref(false) }),
}))

// Las marcas de «Completo» (V46) no son lo que se prueba acá: sin ninguna.
vi.mock('@/composables/useMarcasApartados', () => ({
  useMarcasApartados: () => ({ data: ref([]), isPending: ref(false) }),
  useCambiarMarcaApartado: () => ({
    marcar: { mutateAsync: vi.fn<() => Promise<unknown>>() },
    desmarcar: { mutateAsync: vi.fn<() => Promise<void>>() },
  }),
}))

const EntornoExternoForm = (await import('@/components/fase/EntornoExternoForm.vue')).default

describe('EntornoExternoForm', () => {
  it('muestra los seis campos de texto con su ayuda', () => {
    const w = mount(EntornoExternoForm, { props: { faseId: 1 } })
    expect(w.findAll('textarea')).toHaveLength(6)
    expect(w.text()).toContain('Marco regulatorio')
    expect(w.text()).toContain('Marco normativo')
    expect(w.text()).toContain('Objetivos, estrategias y riesgos del negocio')
    // V69 (NIA 250).
    expect(w.text()).toContain('Cumplimiento de leyes y regulaciones')
  })

  /**
   * Cada ayuda nombra al otro marco: es lo que resuelve la confusión que motivó
   * separarlos, así que forma parte del comportamiento, no de la decoración.
   * Desde el 2026-10-04 las ayudas son de una frase, pero esto se conserva.
   */
  it('cada marco explica qué NO va en él', () => {
    const w = mount(EntornoExternoForm, { props: { faseId: 1 } })
    expect(w.text()).toContain('normas contables y de auditoría van en «Marco normativo»')
    expect(w.text()).toContain('leyes del sector van en «Marco regulatorio»')
  })

  it('manda cada campo en su propia clave', async () => {
    guardarEntorno.mockClear()
    const w = mount(EntornoExternoForm, { props: { faseId: 1 } })
    await w.find('#marcoRegulatorio').setValue('Ley 393 y circulares de ASFI')
    await w.find('#marcoNormativo').setValue('NIIF para las PYMES')
    await w.find('#objetivosEstrategias').setValue('Crecer en cartera PYME')
    await w.find('#cumplimientoLeyes').setValue('Sin sanciones de ASFI')
    await w.find('form').trigger('submit')

    expect(guardarEntorno).toHaveBeenCalledOnce()
    expect(guardarEntorno.mock.calls[0]![0]).toMatchObject({
      marcoRegulatorio: 'Ley 393 y circulares de ASFI',
      marcoNormativo: 'NIIF para las PYMES',
      objetivosEstrategias: 'Crecer en cartera PYME',
      cumplimientoLeyes: 'Sin sanciones de ASFI',
    })
  })
})
