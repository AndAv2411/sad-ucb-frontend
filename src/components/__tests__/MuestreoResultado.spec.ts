import { beforeEach, describe, expect, it, vi } from 'vitest'
import { ref } from 'vue'
import { flushPromises, mount } from '@vue/test-utils'
import type { ResultadoMuestreo } from '@/api/muestreo'

/**
 * El paso del resultado (4.2): la muestra vigente y, desde el 2026-09-30, su descarga en Excel (pedido de auditoría).
 */
const datos = ref<ResultadoMuestreo | null>(null)
vi.mock('@/composables/useMuestreo', () => ({
  useResultadoMuestreo: () => ({ data: datos, isPending: ref(false), isError: ref(false), refetch: vi.fn<() => void>() }),
}))
const descargarResultado = vi.fn<(id: number, nombre: string) => Promise<void>>()
vi.mock('@/api/muestreo', () => ({
  descargarResultado: (id: number, nombre: string) => descargarResultado(id, nombre),
}))
const mostrarError = vi.fn<(e: unknown, titulo?: string) => void>()
vi.mock('@/lib/errores', () => ({ mostrarError: (e: unknown, t?: string) => mostrarError(e, t) }))

const MuestreoResultado = (await import('@/components/fase/MuestreoResultado.vue')).default

const SORTEADO: ResultadoMuestreo = {
  ejecutadoEn: '2026-09-30T15:30:00Z',
  semilla: 4242,
  tamanoMuestra: 2,
  registroDesde: 1,
  registroHasta: 60,
  permitirDuplicados: false,
  partidasEspecificas: 0,
  sorteados: 2,
  elementos: [
    { id: 1, tipo: 'ALEATORIO', posicion: 5, numeroRegistro: 5, codigo: 'C5', cliente: 'Cliente 5', saldo: 500 },
    { id: 2, tipo: 'ALEATORIO', posicion: 9, numeroRegistro: 9, codigo: 'C9', cliente: 'Cliente 9', saldo: 900 },
  ],
}

const montar = () => mount(MuestreoResultado, { props: { muestreoId: 7, nombre: 'Cuentas por cobrar' } })

beforeEach(() => {
  datos.value = SORTEADO
  descargarResultado.mockReset()
  descargarResultado.mockResolvedValue()
})

describe('MuestreoResultado · descarga en Excel', () => {
  it('con un sorteo vigente, descarga el resultado de este muestreo', async () => {
    const w = montar()
    await w.find('[data-testid="descargar-resultado"]').trigger('click')
    await flushPromises()
    expect(descargarResultado).toHaveBeenCalledWith(7, 'Cuentas por cobrar')
  })

  it('sin sorteo no hay nada que descargar', () => {
    datos.value = { ...SORTEADO, ejecutadoEn: null, elementos: [] }
    expect(montar().find('[data-testid="descargar-resultado"]').exists()).toBe(false)
  })

  it('si la descarga falla, lo dice', async () => {
    descargarResultado.mockRejectedValue(new Error('409'))
    const w = montar()
    await w.find('[data-testid="descargar-resultado"]').trigger('click')
    await flushPromises()
    expect(mostrarError).toHaveBeenCalledWith(expect.any(Error), 'No se pudo descargar el resultado')
  })
})
