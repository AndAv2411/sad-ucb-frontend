import { describe, expect, it, vi } from 'vitest'
import { ref } from 'vue'
import { mount } from '@vue/test-utils'
import type { SorteoHistorial } from '@/api/muestreo'

/**
 * El historial de sorteos de la 4.2 (V75, sugerencia del tribunal, 2026-12-10): todos los sorteos, de muestra y de
 * prueba, con quién, la semilla y la justificación del tamaño de ese momento, para que el revisor los vea.
 */
const datos = ref<SorteoHistorial[] | undefined>(undefined)
const isError = ref(false)
vi.mock('@/composables/useMuestreo', () => ({
  useHistorialSorteos: () => ({ data: datos, isPending: ref(false), isFetching: ref(false), isError, refetch: vi.fn<() => void>() }),
}))

const HistorialSorteos = (await import('@/components/fase/HistorialSorteos.vue')).default

function sorteo(campos: Partial<SorteoHistorial>): SorteoHistorial {
  return {
    id: 1,
    tipo: 'MUESTRA',
    vigente: false,
    ejecutadoEn: '2026-12-16T14:00:00Z',
    usuarioNombre: 'Ana Pérez',
    semilla: 12345,
    tamanoMuestra: 3,
    registroDesde: 1,
    registroHasta: 60,
    permitirDuplicados: false,
    partidasEspecificas: 0,
    registrosPoblacion: 60,
    posiciones: [4, 18, 33],
    justificacion: 'Tamaño acordado con el gerente del encargo',
    ...campos,
  }
}

describe('HistorialSorteos', () => {
  it('sin sorteos, lo dice', () => {
    datos.value = []
    const w = mount(HistorialSorteos, { props: { muestreoId: 7 } })
    expect(w.find('[data-testid="historial-vacio"]').text()).toContain('Todavía no se hizo ningún sorteo')
  })

  it('muestra cada sorteo con su tipo, quién, la semilla, los registros y la justificación', () => {
    datos.value = [
      sorteo({ id: 3, vigente: true, semilla: 33, tamanoMuestra: 5, partidasEspecificas: 2, posiciones: [1, 2, 3, 4, 5, 6, 7, 8, 9, 10] }),
      sorteo({ id: 2, tipo: 'PRUEBA', semilla: 22, justificacion: null, usuarioNombre: 'Luis Rojas' }),
      sorteo({ id: 1, semilla: 11 }),
    ]
    const w = mount(HistorialSorteos, { props: { muestreoId: 7 } })
    expect(w.find('[data-testid="historial-resumen"]').text()).toBe(
      '3 sorteos: 2 sorteos dieron una muestra y 1 fue de prueba.',
    )
    const filas = w.findAll('[data-testid="tabla-historial"] tbody tr')
    expect(filas).toHaveLength(3)
    expect(filas[0]!.text()).toContain('Vigente')
    expect(filas[0]!.text()).toContain('+ 2 partidas')
    expect(filas[0]!.text()).toContain('1, 2, 3, 4, 5, 6, 7, 8 y 2 más')
    expect(filas[1]!.text()).toContain('Prueba')
    expect(filas[1]!.text()).toContain('Luis Rojas')
    expect(filas[1]!.text()).toContain('Sin justificación')
    expect(filas[2]!.text()).toContain('Tamaño acordado con el gerente del encargo')
    expect(filas[2]!.text()).toContain('1–60 de 60')
    expect(w.findAll('[data-testid="sorteo-vigente"]')).toHaveLength(1)
  })

  it('si falla la carga, lo dice', () => {
    datos.value = undefined
    isError.value = true
    const w = mount(HistorialSorteos, { props: { muestreoId: 7 } })
    expect(w.text()).toContain('No se pudo cargar el historial de sorteos.')
    isError.value = false
  })
})
