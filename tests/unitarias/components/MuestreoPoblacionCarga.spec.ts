import { beforeEach, describe, expect, it, vi } from 'vitest'
import { nextTick, ref } from 'vue'
import { mount } from '@vue/test-utils'

/**
 * El paso 1 de 4.2: elegir el archivo y mapear sus columnas (2026-09-24).
 *
 * Los dos defectos que cubren estas pruebas eran del mismo tipo — el sistema
 * rechazaba, o dejaba fuera de alcance, archivos perfectamente válidos:
 *
 * - **El formato.** Solo se aceptaba `.xlsx`, y del lado del servidor se decidía
 *   por el tipo MIME que declara el navegador, que en Windows sale del registro:
 *   el mismo archivo pasa en una máquina con Excel instalado y no en una sin él.
 * - **La cabecera.** La vista previa traía 15 filas fijas, así que una planilla
 *   con carátula era imposible de mapear: la fila del encabezado no aparecía en
 *   ninguna parte para poder elegirla.
 */
const vistaPreviaMock = vi.fn<
  (args: { archivo: File; hoja?: number | null; desdeFila?: number | null }) => Promise<unknown>
>()

/** Una tanda de vista previa: `n` filas a partir de `desde`, 1-based como en Excel. */
const tanda = (desde: number, n: number, total: number) => ({
  hojas: [{ indice: 0, nombre: 'Cartera' }],
  hoja: 0,
  filas: Array.from({ length: n }, (_, i) => ({
    numeroFilaExcel: desde + i,
    celdas: [`Fila ${desde + i}`, 'Cliente', '100,00'],
  })),
  desdeFila: desde,
  hastaFila: desde + n - 1,
  totalFilas: total,
})

vi.mock('@/composables/useMuestreo', () => {
  const mutacion = (fn: unknown) => ({ mutateAsync: fn, isPending: ref(false) })
  return {
    usePoblacion: () => ({
      data: ref({
        elementos: [],
        pagina: 0,
        totalPaginas: 0,
        totalElementos: 0,
        poblacionNombre: null,
        totalRegistrosPoblacion: 0,
        totalMontoPoblacion: 0,
      }),
      isPending: ref(false),
      isError: ref(false),
      isFetching: ref(false),
      error: ref(null),
      refetch: vi.fn<() => void>(),
    }),
    useObservaciones: () => ({
      data: ref(null),
      isPending: ref(false),
      isError: ref(false),
      isFetching: ref(false),
      error: ref(null),
      refetch: vi.fn<() => void>(),
    }),
    useGuardarPartidasEspecificas: () => mutacion(vi.fn<() => Promise<unknown>>()),
    useVistaPreviaPoblacion: () => mutacion(vistaPreviaMock),
    useImportarPoblacion: () => mutacion(vi.fn<() => Promise<unknown>>()),
  }
})

const MuestreoPoblacion = (await import('@/components/fase/MuestreoPoblacion.vue')).default
const { limpiarBorradoresPoblacion } = await import('@/lib/borradoresPoblacion')

const montar = () => mount(MuestreoPoblacion, { props: { faseId: 1, muestreoId: 7 } })

/**
 * Elige un archivo como lo haría el usuario. En jsdom `input.files` es de solo
 * lectura, así que se define sobre el elemento antes de disparar el `change`.
 */
async function elegirArchivo(w: ReturnType<typeof montar>, nombre: string) {
  const input = w.find('input[type="file"]')
  const el = input.element as HTMLInputElement
  const archivo = new File(['x'], nombre)
  Object.defineProperty(el, 'files', { value: [archivo], configurable: true })
  await input.trigger('change')
  await nextTick()
  await nextTick()
}

beforeEach(() => {
  vistaPreviaMock.mockReset()
  vistaPreviaMock.mockResolvedValue(tanda(1, 30, 462))
  limpiarBorradoresPoblacion()
})

describe('MuestreoPoblacion · elegir el archivo', () => {
  it('acepta un .xlsm: es el mismo formato OOXML que un .xlsx', async () => {
    const w = montar()
    await elegirArchivo(w, 'cartera.xlsm')

    expect(vistaPreviaMock).toHaveBeenCalledOnce()
    expect(w.text()).not.toContain('debe ser un Excel')
  })

  /** Rechazar está bien; rechazar sin decir qué hacer, no. */
  it('un .xls de Excel 97-2003 se rechaza diciendo cómo convertirlo', async () => {
    const w = montar()
    await elegirArchivo(w, 'cartera.xls')

    expect(vistaPreviaMock).not.toHaveBeenCalled()
    expect(w.text()).toContain('guárdalo como .xlsx')
  })

  /** Muchos sistemas contables exportan CSV; el backend lo convierte en una hoja (2026-10-01). */
  it('acepta un .csv: el backend lo lee como una hoja', async () => {
    const w = montar()
    await elegirArchivo(w, 'mayor.csv')

    expect(vistaPreviaMock).toHaveBeenCalledOnce()
    expect(w.text()).not.toContain('debe ser un Excel')
  })

  it('un archivo de otro tipo se rechaza nombrando los formatos válidos', async () => {
    const w = montar()
    await elegirArchivo(w, 'cartera.pdf')

    expect(vistaPreviaMock).not.toHaveBeenCalled()
    expect(w.text()).toContain('o un CSV')
  })

  it('el selector de archivos ofrece los tres formatos', () => {
    expect(montar().find('input[type="file"]').attributes('accept')).toBe('.xlsx,.xlsm,.csv')
  })
})

describe('MuestreoPoblacion · la cabecera puede estar más abajo', () => {
  it('dice qué tramo de la hoja se está viendo', async () => {
    const w = montar()
    await elegirArchivo(w, 'cartera.xlsx')

    expect(w.find('[data-testid="filas-mostradas"]').text()).toMatch(/1.*30.*462/)
  })

  it('con filas por ver ofrece cargar más, y avisa que sirve para la cabecera', async () => {
    const w = montar()
    await elegirArchivo(w, 'cartera.xlsx')

    expect(w.find('[data-testid="cargar-mas-filas"]').exists()).toBe(true)
    expect(w.text()).toContain('Si la cabecera está más abajo')
  })

  it('sin filas por ver no ofrece nada ni habla de la cabecera', async () => {
    vistaPreviaMock.mockResolvedValue(tanda(1, 12, 12))
    const w = montar()
    await elegirArchivo(w, 'cartera.xlsx')

    expect(w.find('[data-testid="cargar-mas-filas"]').exists()).toBe(false)
    expect(w.text()).not.toContain('Si la cabecera está más abajo')
  })

  /**
   * El corazón del arreglo: la tanda siguiente se **agrega**. Si reemplazara,
   * el desplegable dejaría de ofrecer las filas de antes y el usuario no podría
   * comparar el encabezado con las filas de datos que ya vio.
   */
  it('cargar más filas las acumula en vez de reemplazarlas', async () => {
    const w = montar()
    await elegirArchivo(w, 'cartera.xlsx')
    expect(w.text()).toContain('Fila 1')

    vistaPreviaMock.mockResolvedValue(tanda(31, 30, 462))
    await w.find('[data-testid="cargar-mas-filas"]').trigger('click')
    await nextTick()

    expect(vistaPreviaMock).toHaveBeenLastCalledWith(
      expect.objectContaining({ desdeFila: 31, hoja: 0 }),
    )
    expect(w.text()).toContain('Fila 1')
    expect(w.text()).toContain('Fila 60')
    expect(w.find('[data-testid="filas-mostradas"]').text()).toMatch(/1.*60.*462/)
  })

  /** Una tanda más allá del final no puede hacer retroceder el contador. */
  it('el tramo mostrado nunca retrocede', async () => {
    vistaPreviaMock.mockResolvedValue(tanda(1, 30, 40))
    const w = montar()
    await elegirArchivo(w, 'cartera.xlsx')

    vistaPreviaMock.mockResolvedValue({ ...tanda(31, 0, 40), hastaFila: 10 })
    await w.find('[data-testid="cargar-mas-filas"]').trigger('click')
    await nextTick()

    expect(w.find('[data-testid="filas-mostradas"]').text()).toMatch(/1.*30.*40/)
  })
})

/**
 * Pedido del autor (2026-09-30): cargar un Excel, cambiar a otro muestreo y volver borraba todo. Ahora la carga a
 * medio hacer se retoma como se dejó. **No se importa sola**: importar reemplaza la población y el sorteo.
 */
describe('MuestreoPoblacion · carga a medio hacer', () => {
  type Vm = { mapeo: { filaCabecera: number | null; colSaldo: number | null } }

  it('al volver al muestreo, la carga sigue como se dejó, con aviso y sin importar nada', async () => {
    const w = montar()
    await elegirArchivo(w, 'cartera.xlsx')
    ;(w.vm as unknown as Vm).mapeo.colSaldo = 2
    w.unmount()

    const otraVez = montar()
    await nextTick()

    expect(otraVez.find('[data-testid="carga-retomada"]').text()).toContain('cartera.xlsx')
    expect((otraVez.vm as unknown as Vm).mapeo.colSaldo).toBe(2)
    expect(otraVez.text()).toContain('Vista previa del archivo')
    // Se retomó lo que había: no se volvió a pedir la vista previa.
    expect(vistaPreviaMock).toHaveBeenCalledOnce()
  })

  it('cada muestreo tiene su propia carga', async () => {
    const w = montar()
    await elegirArchivo(w, 'cartera.xlsx')
    w.unmount()

    const otro = mount(MuestreoPoblacion, { props: { faseId: 1, muestreoId: 8 } })
    await nextTick()
    expect(otro.find('[data-testid="carga-retomada"]').exists()).toBe(false)
    expect(otro.text()).not.toContain('Vista previa del archivo')
  })

  it('"Descartar esta carga" la olvida', async () => {
    const w = montar()
    await elegirArchivo(w, 'cartera.xlsx')
    w.unmount()

    const otraVez = montar()
    await nextTick()
    await otraVez.find('[data-testid="descartar-carga"]').trigger('click')
    expect(otraVez.text()).not.toContain('Vista previa del archivo')
    otraVez.unmount()

    const terceraVez = montar()
    await nextTick()
    expect(terceraVez.find('[data-testid="carga-retomada"]').exists()).toBe(false)
  })

  it('cerrar sesión olvida las cargas a medio hacer', async () => {
    const w = montar()
    await elegirArchivo(w, 'cartera.xlsx')
    w.unmount()

    limpiarBorradoresPoblacion()

    expect(montar().find('[data-testid="carga-retomada"]').exists()).toBe(false)
  })
})

/** Piloto, 2026-10-25: con la cabecera de la guía, las columnas vienen sugeridas y se avisa que hay que revisarlas. */
describe('MuestreoPoblacion · columnas sugeridas por la cabecera', () => {
  type VmMapeo = { mapeo: Record<'filaCabecera' | 'colNumeroFila' | 'colCodigo' | 'colCliente' | 'colSaldo', number | null> }

  it('las sugiere y avisa que se revisen', async () => {
    vistaPreviaMock.mockResolvedValue({
      ...tanda(1, 2, 3),
      filas: [
        { numeroFilaExcel: 1, celdas: ['N°', 'Fecha', 'Código', 'Cliente', 'Saldo (Bs)'] },
        { numeroFilaExcel: 2, celdas: ['1', '03/03/2026', 'F-1001', 'Colegio San Andrés', '7508,10'] },
      ],
    })
    const w = montar()
    await elegirArchivo(w, 'poblacion-ventas.xlsx')
    const m = (w.vm as unknown as VmMapeo).mapeo
    expect(m).toMatchObject({ filaCabecera: 1, colNumeroFila: 0, colCodigo: 2, colCliente: 3, colSaldo: 4 })
    expect(w.find('[data-testid="columnas-sugeridas"]').text()).toContain('Se sugirieron 4 columnas')
  })

  it('sin títulos reconocibles no sugiere nada ni avisa', async () => {
    vistaPreviaMock.mockResolvedValue({
      ...tanda(1, 2, 3),
      filas: [
        { numeroFilaExcel: 1, celdas: ['Campo A', 'Campo B', 'Campo C'] },
        { numeroFilaExcel: 2, celdas: ['x', 'y', '100,00'] },
      ],
    })
    const w = montar()
    await elegirArchivo(w, 'cartera.xlsx')
    const m = (w.vm as unknown as VmMapeo).mapeo
    expect([m.colNumeroFila, m.colCodigo, m.colCliente, m.colSaldo]).toEqual([null, null, null, null])
    expect(w.find('[data-testid="columnas-sugeridas"]').exists()).toBe(false)
  })
})
