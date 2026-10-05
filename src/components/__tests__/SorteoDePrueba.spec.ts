import { beforeEach, describe, expect, it, vi } from 'vitest'
import { ref } from 'vue'
import { flushPromises, mount } from '@vue/test-utils'
import type { PruebaMuestreo } from '@/api/muestreo'

/**
 * El sorteo de prueba de 4.2 (B6 del Dr. Mendoza, 2026-10-05): lo que se fija es lo que la pantalla promete —que dice
 * si el sorteo se reproduce, con cuántos coincide, y que nunca se confunde con la muestra—, no el dibujo.
 */
const prueba = ref<PruebaMuestreo | null>(null)
const ejecutar = vi.fn<(semilla: number | null) => Promise<PruebaMuestreo>>()
vi.mock('@/composables/useMuestreo', () => ({
  usePruebaMuestreo: () => ({ data: prueba }),
  useEjecutarPrueba: () => ({ mutateAsync: (s: number | null) => ejecutar(s), isPending: ref(false) }),
}))
vi.mock('@/lib/errores', () => ({ mostrarError: vi.fn<() => void>() }))

const SorteoDePrueba = (await import('@/components/fase/SorteoDePrueba.vue')).default

const elemento = (posicion: number) => ({
  id: null as unknown as number,
  tipo: 'ALEATORIO' as const,
  posicion,
  numeroRegistro: posicion,
  codigo: null,
  cliente: null,
  saldo: null,
  datos: null,
})
const conPrueba = (extra: Partial<PruebaMuestreo>): PruebaMuestreo => ({
  ejecutadoEn: '2026-10-05T21:00:00Z',
  semilla: 999,
  semillaPrincipal: 12345,
  mismaSemilla: false,
  tamanoMuestra: 3,
  partidasEspecificas: 0,
  elementos: [elemento(2), elemento(7), elemento(9)],
  coincidenConLaMuestra: 1,
  sorteadosEnLaMuestra: 3,
  columnas: null,
  etiquetas: null,
  ...extra,
})
const montar = (props = {}) =>
  mount(SorteoDePrueba, { props: { muestreoId: 5, posicionesMuestra: [2, 4, 6], ...props } })

beforeEach(() => {
  prueba.value = null
  ejecutar.mockReset().mockResolvedValue(conPrueba({}))
})

describe('SorteoDePrueba', () => {
  it('dice que no reemplaza la muestra', () => {
    expect(montar().text()).toContain('No reemplaza la muestra')
    expect(montar().find('[data-testid="resultado-prueba"]').exists()).toBe(false)
  })

  it('con otra semilla, con cuántos registros coincide, y su propia tabla con los que también están en la muestra', () => {
    prueba.value = conPrueba({})
    const w = montar()
    expect(w.find('[data-testid="coincidencias"]').text()).toBe('Coincide con la muestra en 1 de 3 registros.')
    const filas = w.findAll('[data-testid="tabla-prueba"] tbody tr')
    expect(filas).toHaveLength(3)
    expect(filas.filter((f) => f.classes().includes('fila-coincide')).map((f) => f.find('.registro-pildora').text())).toEqual(['2'])
    expect(filas[0]!.text()).toContain('También')
  })

  /** Lo que el método de IDEA promete: con la semilla principal, la misma muestra. */
  it('con la semilla principal y todo coincidente, dice que el sorteo se reproduce', () => {
    prueba.value = conPrueba({ mismaSemilla: true, semilla: 12345, coincidenConLaMuestra: 3 })
    expect(montar().find('[data-testid="se-reproduce"]').exists()).toBe(true)
  })

  it('sin muestra, no hay con qué comparar', () => {
    prueba.value = conPrueba({ coincidenConLaMuestra: null })
    expect(montar().text()).toContain('Todavía no hay muestra con que compararla.')
  })

  it('«Probar con la principal» prueba con esa semilla; «Probar» sin escribir, al azar', async () => {
    prueba.value = conPrueba({ ejecutadoEn: null, elementos: [] })
    const w = montar()
    await w.find('[data-testid="probar-principal"]').trigger('click')
    await flushPromises()
    expect(ejecutar).toHaveBeenLastCalledWith(12345)
    await w.find('[data-testid="probar-semilla"]').trigger('click')
    await flushPromises()
    expect(ejecutar).toHaveBeenLastCalledWith(null)
  })

  it('en solo lectura se ve la prueba guardada pero no se puede probar', () => {
    prueba.value = conPrueba({})
    const w = montar({ soloLectura: true })
    expect(w.find('[data-testid="probar-semilla"]').exists()).toBe(false)
    expect(w.find('[data-testid="resultado-prueba"]').exists()).toBe(true)
  })
})
