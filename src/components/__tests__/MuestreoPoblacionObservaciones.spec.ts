import { describe, expect, it, vi } from 'vitest'
import { ref } from 'vue'
import { flushPromises, mount } from '@vue/test-utils'
import type { ObservacionesPoblacion } from '@/api/muestreo'

/**
 * Observaciones sobre la población (4.2, 2026-09-30): a pedido de auditoría, la pantalla lleva el
 * resumen —cuántos registros cumple cada regla— y el detalle se descarga en .txt, en vez de una
 * lista larga.
 */
const observaciones = ref<ObservacionesPoblacion | null>(null)
const descargar = vi.fn<(id: number, nombre: string) => Promise<void>>().mockResolvedValue()

const consulta = (data: unknown) => ({
  data: ref(data),
  isPending: ref(false),
  isError: ref(false),
  isFetching: ref(false),
  error: ref(null),
  refetch: vi.fn<() => void>(),
})

vi.mock('@/composables/useMuestreo', () => ({
  usePoblacion: () =>
    consulta({
      elementos: [
        { id: 1, posicion: 1, numeroFila: 8, codigo: 'C1', cliente: 'Huanca', saldo: 120.97, seleccionado: false },
        { id: 2, posicion: 2, numeroFila: 9, codigo: 'C2', cliente: 'Comextro', saldo: null, seleccionado: false },
      ],
      pagina: 0,
      totalPaginas: 1,
      totalElementos: 2,
      poblacionNombre: 'cartera',
      totalRegistrosPoblacion: 2,
      totalMontoPoblacion: 120.97,
    }),
  useObservaciones: () => ({ ...consulta(null), data: observaciones }),
  useVistaPreviaPoblacion: () => ({ mutateAsync: vi.fn<() => Promise<unknown>>(), isPending: ref(false) }),
  useImportarPoblacion: () => ({ mutateAsync: vi.fn<() => Promise<unknown>>(), isPending: ref(false) }),
  useGuardarPartidasEspecificas: () => ({ mutateAsync: vi.fn<() => Promise<unknown>>(), isPending: ref(false) }),
}))
vi.mock('@/api/muestreo', async (original) => ({
  ...(await original<typeof import('@/api/muestreo')>()),
  descargarObservaciones: (id: number, nombre: string) => descargar(id, nombre),
}))

const MuestreoPoblacion = (await import('@/components/fase/MuestreoPoblacion.vue')).default

const montar = () => mount(MuestreoPoblacion, { props: { faseId: 1, muestreoId: 7 } })

describe('MuestreoPoblacion · observaciones', () => {
  it('muestra solo las reglas que encontraron algo, con su recuento', () => {
    observaciones.value = {
      materialidadEjecucion: 100,
      registros: 2,
      importesSinCentavos: 0,
      grupos: [
        { clave: 'SOBRE_MATERIALIDAD', titulo: 'Saldo igual o mayor que la materialidad de ejecución', sugerencia: 'x', cantidad: 1, yaEspecificas: 0 },
        { clave: 'SIN_SALDO', titulo: 'Registros sin saldo', sugerencia: 'y', cantidad: 1, yaEspecificas: 0 },
        { clave: 'NEGATIVO', titulo: 'Saldos negativos', sugerencia: 'z', cantidad: 0, yaEspecificas: 0 },
      ],
    }
    const w = montar()
    expect(w.find('[data-testid="observacion-SOBRE_MATERIALIDAD"]').text()).toContain('1')
    expect(w.find('[data-testid="observacion-SIN_SALDO"]').exists()).toBe(true)
    expect(w.find('[data-testid="observacion-NEGATIVO"]').exists()).toBe(false)
    expect(w.text()).toContain('La materialidad de ejecución es la de 4.1')
  })

  it('el detalle se descarga en .txt', async () => {
    observaciones.value = { materialidadEjecucion: null, registros: 2, importesSinCentavos: 0, grupos: [] }
    const w = montar()
    await w.find('[data-testid="descargar-observaciones"]').trigger('click')
    await flushPromises()
    expect(descargar).toHaveBeenCalledWith(7, 'cartera')
    expect(w.text()).toContain('Sin materialidad de ejecución en 4.1')
  })

  it('la tabla muestra el número de registro y marca los que no tienen saldo', () => {
    observaciones.value = null
    const w = montar()
    expect(w.text()).toContain('Reg.')
    // El importe vacío se marca con una raya (desde el 2026-10-01; antes decía «sin saldo»).
    expect(w.findAll('tbody td').map((td) => td.text())).toContain('—')
  })
})
