import { beforeEach, describe, expect, it, vi } from 'vitest'
import { ref } from 'vue'
import { flushPromises, mount } from '@vue/test-utils'
import type { ResultadoMuestreo } from '@/api/muestreo'

/**
 * El paso del resultado (4.2): la muestra vigente y, desde el 2026-09-30, su descarga en Excel (pedido de auditoría).
 */
const datos = ref<ResultadoMuestreo | null>(null)
/** Los totales de la población, para la cobertura de la muestra (B3, 2026-10-05). */
const poblacion = ref<{ totalMontoPoblacion: number | null; totalRegistrosPoblacion: number | null }>({
  totalMontoPoblacion: 5600,
  totalRegistrosPoblacion: 60,
})
vi.mock('@/composables/useMuestreo', () => ({
  useResultadoMuestreo: () => ({ data: datos, isPending: ref(false), isError: ref(false), refetch: vi.fn<() => void>() }),
  useMuestreo: () => ({ data: poblacion }),
  // El sorteo de prueba (B6) no es lo que se prueba acá: sin prueba.
  usePruebaMuestreo: () => ({ data: ref(null) }),
  useEjecutarPrueba: () => ({ mutateAsync: vi.fn<() => Promise<unknown>>(), isPending: ref(false) }),
  // El historial (V75) tiene su propio spec: acá, vacío.
  useHistorialSorteos: () => ({ data: ref([]), isPending: ref(false), isError: ref(false) }),
}))
const descargarResultado = vi.fn<(id: number, nombre: string) => Promise<void>>()
vi.mock('@/api/muestreo', () => ({
  descargarResultado: (id: number, nombre: string) => descargarResultado(id, nombre),
}))
const mostrarError = vi.fn<(e: unknown, titulo?: string) => void>()
vi.mock('@/lib/errores', () => ({ mostrarError: (e: unknown, t?: string) => mostrarError(e, t) }))
const toastExito = vi.fn<(detalle: string, titulo?: string) => void>()
vi.mock('@/lib/toast', () => ({ toastExito: (d: string, t?: string) => toastExito(d, t) }))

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
    { id: 1, tipo: 'ALEATORIO', posicion: 5, numeroRegistro: 5, codigo: 'C5', cliente: 'Cliente 5', saldo: 500, datos: null },
    { id: 2, tipo: 'ALEATORIO', posicion: 9, numeroRegistro: 9, codigo: 'C9', cliente: 'Cliente 9', saldo: 900, datos: null },
  ],
  columnas: null,
  etiquetas: null,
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

/**
 * Poblaciones de cualquier tipo (V42, 2026-10-01): la muestra muestra las columnas del Excel con sus nombres, el importe
 * como monto y los enteros (un NIT, un código) sin separador de miles.
 */
describe('MuestreoResultado · columnas del Excel', () => {
  it('muestra las columnas del Excel con sus nombres y el importe como monto', () => {
    datos.value = {
      ...SORTEADO,
      columnas: ['Código', 'Artículo', 'NIT', 'Valor total'],
      etiquetas: { numero: null, codigo: 'Código', descripcion: 'Artículo', importe: 'Valor total', indiceImporte: 3 },
      elementos: [
        { ...SORTEADO.elementos[0]!, datos: ['INV-1', 'Tornillos', 1234567890123, 30] },
      ],
    }
    const w = montar()
    const encabezados = w.findAll('th').map((th) => th.text())
    expect(encabezados).toEqual(expect.arrayContaining(['Código', 'Artículo', 'NIT', 'Valor total']))
    expect(encabezados).not.toContain('Cliente')
    const celdas = w.findAll('tbody td').map((td) => td.text())
    expect(celdas).toEqual(expect.arrayContaining(['Tornillos', '1234567890123', '30,00']))
  })
})

/** Moverse por la muestra (2026-10-02): ver un tipo a la vez, buscar y copiar la semilla. */
describe('MuestreoResultado · moverse por la muestra', () => {
  const CON_PARTIDA: ResultadoMuestreo = {
    ...SORTEADO,
    partidasEspecificas: 1,
    elementos: [
      { id: 3, tipo: 'PARTIDA_ESPECIFICA', posicion: 2, numeroRegistro: 2, codigo: 'C2', cliente: 'Cliente 2', saldo: 200, datos: null },
      ...SORTEADO.elementos,
    ],
  }
  const filas = (w: ReturnType<typeof montar>) => w.findAll('tbody tr').filter((tr) => tr.findAll('td').length > 1)

  it('filtra por tipo y dice cuántos se ven', async () => {
    datos.value = CON_PARTIDA
    const w = montar()
    expect(filas(w)).toHaveLength(3)

    const partidas = w.findAll('[data-testid="filtro-muestra"]').find((b) => b.text().includes('Partidas específicas'))!
    expect(partidas.text()).toContain('1')
    await partidas.trigger('click')
    expect(filas(w)).toHaveLength(1)
    expect(w.find('[data-testid="resumen-muestra"]').text()).toBe('1 de 3 registros')
  })

  it('un número busca ese registro', async () => {
    datos.value = CON_PARTIDA
    const w = montar()
    await w.find('[data-testid="buscar-muestra"]').setValue('9')
    expect(filas(w)).toHaveLength(1)
    expect(filas(w)[0]!.text()).toContain('Cliente 9')
  })

  it('copia la semilla', async () => {
    const writeText = vi.fn<(t: string) => Promise<void>>().mockResolvedValue()
    Object.assign(navigator, { clipboard: { writeText } })
    const w = montar()
    await w.find('[data-testid="copiar-semilla"]').trigger('click')
    await flushPromises()
    expect(writeText).toHaveBeenCalledWith('4242')
    expect(toastExito).toHaveBeenCalled()
  })
})

/**
 * Cuánto de la población cubre la muestra (B3, 2026-10-05): el diseño de la muestra, no la evaluación de sus
 * resultados. Los dos sorteados suman 1.400 de 5.600 (25 %) y son 2 de 60 registros (3,3 %).
 */
describe('MuestreoResultado · cobertura de la población', () => {
  it('dice qué parte del monto y de los registros cubre la muestra', () => {
    const t = montar().find('[data-testid="cobertura-muestra"]').text()
    expect(t).toContain('cubre el 25 % del monto de la población')
    expect(t).toContain('el 3,3 % de sus registros')
  })

  it('sin los totales de la población no la muestra', () => {
    poblacion.value = { totalMontoPoblacion: null, totalRegistrosPoblacion: null }
    expect(montar().find('[data-testid="cobertura-muestra"]').exists()).toBe(false)
    poblacion.value = { totalMontoPoblacion: 5600, totalRegistrosPoblacion: 60 }
  })
})
