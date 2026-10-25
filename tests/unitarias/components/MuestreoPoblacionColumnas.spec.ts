import { describe, expect, it, vi } from 'vitest'
import { nextTick, ref } from 'vue'
import { flushPromises, mount } from '@vue/test-utils'
import type { PoblacionPaginada, ResumenImportacion } from '@/api/muestreo'

/**
 * Poblaciones de cualquier tipo (V42, 2026-10-01): la tabla muestra las columnas del Excel con sus nombres —no
 * «Cliente» y «Saldo»—, el total se llama como la columna del importe (o no se muestra si no hay), y al importar se
 * avisa lo que se saltó, lo oculto, lo combinado y lo recortado.
 */
const poblacion = ref<PoblacionPaginada | null>(null)

const consulta = (data: unknown) => ({
  data: ref(data),
  isPending: ref(false),
  isError: ref(false),
  isFetching: ref(false),
  error: ref(null),
  refetch: vi.fn<() => void>(),
})

vi.mock('@/composables/useMuestreo', () => ({
  usePoblacion: () => ({ ...consulta(null), data: poblacion }),
  useObservaciones: () => consulta(null),
  useVistaPreviaPoblacion: () => ({ mutateAsync: vi.fn<() => Promise<unknown>>(), isPending: ref(false) }),
  useImportarPoblacion: () => ({ mutateAsync: vi.fn<() => Promise<unknown>>(), isPending: ref(false) }),
  useGuardarPartidasEspecificas: () => ({ mutateAsync: vi.fn<() => Promise<unknown>>(), isPending: ref(false) }),
}))

const MuestreoPoblacion = (await import('@/components/fase/MuestreoPoblacion.vue')).default

function inventario(conImporte: boolean): PoblacionPaginada {
  return {
    elementos: [
      {
        id: 1,
        posicion: 1,
        numeroFila: 2,
        codigo: 'INV-1',
        cliente: 'Tornillos',
        saldo: conImporte ? 30 : null,
        seleccionado: false,
        datos: conImporte ? ['INV-1', 'Tornillos', 12, 2.5, 30] : ['INV-1', 'Tornillos', 12],
      },
    ],
    pagina: 0,
    totalPaginas: 1,
    totalElementos: 1,
    poblacionNombre: 'inventario',
    totalRegistrosPoblacion: 1,
    totalMontoPoblacion: conImporte ? 30 : 0,
    columnas: conImporte
      ? ['Código', 'Artículo', 'Cantidad', 'Costo unitario', 'Valor total']
      : ['Código', 'Artículo', 'Cantidad'],
    etiquetas: {
      numero: null,
      codigo: 'Código',
      descripcion: 'Artículo',
      importe: conImporte ? 'Valor total' : null,
      indiceImporte: conImporte ? 4 : null,
    },
    partidasEspecificas: 0,
    columnasNumericas: null,
  }
}

async function montar() {
  const w = mount(MuestreoPoblacion, { props: { faseId: 1, muestreoId: 7 } })
  await flushPromises()
  return w
}

describe('MuestreoPoblacion · columnas del Excel', () => {
  it('la tabla lleva las columnas del Excel con sus nombres, y el importe como monto', async () => {
    poblacion.value = inventario(true)
    const w = await montar()

    const encabezados = w.findAll('th').map((th) => th.text())
    expect(encabezados).toEqual(expect.arrayContaining(['Artículo', 'Cantidad', 'Costo unitario', 'Valor total']))
    expect(encabezados).not.toContain('Cliente')
    const celdas = w.findAll('tbody td').map((td) => td.text())
    expect(celdas).toEqual(expect.arrayContaining(['Tornillos', '12', '2,5', '30,00']))
    expect(w.find('[data-testid="total-poblacion"]').text()).toContain('Total de «Valor total»')
  })

  // Piloto, 2026-10-25: dos participantes importaron y no llegaron a sortear; el siguiente paso queda a la vista.
  it('con la población cargada ofrece seguir al sorteo; firmada, no', async () => {
    poblacion.value = inventario(true)
    const w = await montar()
    await w.find('[data-testid="ir-al-sorteo"]').trigger('click')
    expect(w.emitted('irAlSorteo')).toHaveLength(1)

    const firmada = mount(MuestreoPoblacion, { props: { faseId: 1, muestreoId: 7, bloqueado: true } })
    await flushPromises()
    expect(firmada.find('[data-testid="ir-al-sorteo"]').exists()).toBe(false)
  })

  // Un muestreo de atributos (sin importe): un «Saldo total: 0,00» diría algo que el Excel no dice.
  it('sin columna de importe no muestra un total', async () => {
    poblacion.value = inventario(false)
    const w = await montar()
    expect(w.find('[data-testid="total-poblacion"]').exists()).toBe(false)
  })

  it('una población importada antes de V42 se ve como siempre', async () => {
    poblacion.value = { ...inventario(true), columnas: null, etiquetas: null }
    const w = await montar()
    const encabezados = w.findAll('th').map((th) => th.text())
    expect(encabezados).toEqual(expect.arrayContaining(['N°', 'Código', 'Cliente', 'Saldo']))
    expect(w.find('[data-testid="total-poblacion"]').text()).toContain('Saldo total')
  })

  it('al importar avisa las filas de total saltadas y las ocultas', async () => {
    poblacion.value = inventario(true)
    const w = await montar()
    const resumen: ResumenImportacion = {
      poblacionNombre: 'inventario',
      totalRegistrosPoblacion: 40,
      totalMontoPoblacion: 1000,
      sinSaldo: 0,
      filasNoDatos: [],
      saldosNegativos: 0,
      saldosEnCero: 0,
      filasTotales: [44],
      filasOcultas: [12, 13],
      valoresRecortados: 0,
      celdasCompletadas: 0,
      filasNotas: [],
      saldosIlegibles: [],
    }
    ;(w.vm as unknown as { ultimaImportacion: ResumenImportacion | null }).ultimaImportacion = resumen
    await nextTick()

    expect(w.find('[data-testid="aviso-totales"]').text()).toContain('44')
    expect(w.find('[data-testid="aviso-ocultas"]').text()).toContain('12, 13')
    expect(w.find('[data-testid="aviso-saldos-ilegibles"]').exists()).toBe(false)

    // Un saldo que no era un monto entró sin saldo (2026-10-09): se dice cuál y qué decía.
    ;(w.vm as unknown as { ultimaImportacion: ResumenImportacion | null }).ultimaImportacion = {
      ...resumen,
      sinSaldo: 1,
      saldosIlegibles: [{ fila: 7, valor: 'N/A' }],
    }
    await nextTick()
    expect(w.find('[data-testid="aviso-saldos-ilegibles"]').text()).toContain(
      'La fila 7 («N/A») tenía un saldo que no es un monto',
    )
    // El que no era un monto ya se dijo con su fila: no se cuenta otra vez entre los que vinieron sin importe.
    expect(w.find('[data-testid="aviso-sin-importe"]').exists()).toBe(false)
  })
})
