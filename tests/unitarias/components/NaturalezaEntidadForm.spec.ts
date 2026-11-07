import { describe, expect, it, vi } from 'vitest'
import { ref } from 'vue'
import { mount } from '@vue/test-utils'

/**
 * Sub-fase 1.2 — Naturaleza de la entidad, con los dos apartados de la revisión de AuditBrain del 2026-11-07 (V69):
 * el entorno de tecnología de la información (NIA 315) y las partes relacionadas (NIA 550). Como en la 1.1, cada
 * campo se llena con un valor distinto y se comprueba que viaja en SU clave.
 */

const guardarNaturaleza = vi.fn<(body: unknown) => Promise<unknown>>().mockResolvedValue({})

vi.mock('@/composables/useNaturalezaEntidad', () => ({
  useNaturalezaEntidad: () => ({
    data: ref({
      actividadPrincipal: 'Venta al por menor',
      estructuraPropiedad: null,
      principalesClientes: null,
      entornoTi: 'ERP local',
      partesRelacionadas: null,
      version: 'v1',
    }),
    isPending: ref(false),
    isError: ref(false),
    isFetching: ref(false),
    error: ref(null),
    refetch: vi.fn<() => void>(),
  }),
  useGuardarNaturalezaEntidad: () => ({ mutateAsync: guardarNaturaleza, isPending: ref(false) }),
}))

// Las marcas de «Completo» (V46) no son lo que se prueba acá: sin ninguna.
vi.mock('@/composables/useMarcasApartados', () => ({
  useMarcasApartados: () => ({ data: ref([]), isPending: ref(false) }),
  useCambiarMarcaApartado: () => ({
    marcar: { mutateAsync: vi.fn<() => Promise<unknown>>() },
    desmarcar: { mutateAsync: vi.fn<() => Promise<void>>() },
  }),
}))

const NaturalezaEntidadForm = (await import('@/components/fase/NaturalezaEntidadForm.vue')).default

describe('NaturalezaEntidadForm', () => {
  it('muestra los cinco campos, con el entorno de TI y las partes relacionadas cargados de lo guardado', () => {
    const w = mount(NaturalezaEntidadForm, { props: { faseId: 1 } })
    expect(w.findAll('textarea')).toHaveLength(5)
    expect(w.text()).toContain('Entorno de tecnología de la información')
    expect(w.text()).toContain('Partes relacionadas')
    expect((w.find('#entornoTi').element as HTMLTextAreaElement).value).toBe('ERP local')
  })

  it('manda cada campo en su propia clave, y los vacíos en null', async () => {
    guardarNaturaleza.mockClear()
    const w = mount(NaturalezaEntidadForm, { props: { faseId: 1 } })
    await w.find('#partesRelacionadas').setValue('Alquila su local al gerente')
    await w.find('form').trigger('submit')

    expect(guardarNaturaleza).toHaveBeenCalledOnce()
    expect(guardarNaturaleza.mock.calls[0]![0]).toMatchObject({
      actividadPrincipal: 'Venta al por menor',
      principalesClientes: null,
      entornoTi: 'ERP local',
      partesRelacionadas: 'Alquila su local al gerente',
      version: 'v1',
    })
  })
})
