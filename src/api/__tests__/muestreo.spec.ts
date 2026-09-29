import { describe, expect, it, vi } from 'vitest'

/**
 * Cliente del muestreo (4.2).
 *
 * Lo que más importa fijar acá es el **mapeo de columnas del Excel**: viaja
 * como query params (el backend los declara con `@RequestParam`, igual que en
 * `POST /evidencias`) y el multipart lleva solo el archivo. Si un parámetro se
 * perdiera por el camino, la población se importaría con los campos corridos
 * **sin ningún error**.
 */
type Respuesta = Promise<{ data: unknown }>

const get = vi.fn<(url: string, config?: unknown) => Respuesta>()
const post = vi.fn<(url: string, body?: unknown, config?: unknown) => Respuesta>()
const put = vi.fn<(url: string, body?: unknown) => Respuesta>()

// Los topes de tiempo también se exportan desde `@/api/http`: un mock que solo
// devuelva `http` rompe cualquier módulo que los importe.
vi.mock('@/api/http', () => ({
  TIMEOUT_MS: 30_000,
  TIMEOUT_ARCHIVOS_MS: 300_000,
  http: {
    get: (...a: [string, unknown?]) => get(...a),
    post: (...a: [string, unknown?, unknown?]) => post(...a),
    put: (...a: [string, unknown?]) => put(...a),
  },
}))

const {
  vistaPreviaPoblacion,
  importarPoblacion,
  getPoblacion,
  guardarPartidasEspecificas,
  getConfiguracion,
  ejecutarMuestreo,
  getResultado,
  confirmarMuestreo,
} = await import('@/api/muestreo')

const XLSX = new File(['x'], 'poblacion.xlsx', {
  type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
})

describe('api/muestreo', () => {
  it('la vista previa no lleva mapeo: solo el archivo', async () => {
    post.mockResolvedValue({ data: { hojas: [], hoja: 0, filas: [] } })
    await vistaPreviaPoblacion(700, XLSX)

    const [url, body, config] = post.mock.calls[0]!
    expect(url).toBe('/fases/700/muestreo/poblacion/vista-previa')
    expect(body).toBeInstanceOf(FormData)
    // Lo que importa es que **no viaje el mapeo**: la vista previa es cruda, el
    // usuario todavía no dijo qué es cada columna. Antes se afirmaba
    // `config === undefined`, que era un proxy frágil — dejó de valer en cuanto
    // la llamada sumó un `timeout`, sin que nada del contrato hubiera cambiado.
    // Por lo mismo tampoco se afirma `params === undefined`: al sumarse
    // `desdeFila` (2026-09-24) pasó a ser siempre un objeto, vacío si no hay
    // nada que mandar. Lo que se afirma es la intención: no va ningún parámetro.
    expect(Object.keys((config as { params?: object }).params ?? {})).toEqual([])
  })

  /** La tanda siguiente de la vista previa, para buscar la cabecera más abajo. */
  it('la vista previa pide la tanda que arranca en la fila indicada', async () => {
    post.mockResolvedValue({ data: { hojas: [], hoja: 0, filas: [] } })
    await vistaPreviaPoblacion(700, XLSX, 0, 31)
    expect((post.mock.calls[0]![2] as { params: unknown }).params).toEqual({
      hoja: 0,
      desdeFila: 31,
    })
  })

  /** La hoja 0 es una hoja: un `if (hoja)` la descartaría y el backend leería la primera visible. */
  it('la vista previa pide la hoja elegida, incluida la 0', async () => {
    post.mockResolvedValue({ data: { hojas: [], hoja: 2, filas: [] } })
    await vistaPreviaPoblacion(700, XLSX, 2)
    expect((post.mock.calls[0]![2] as { params: unknown }).params).toEqual({ hoja: 2 })

    post.mockClear()
    await vistaPreviaPoblacion(700, XLSX, 0)
    expect((post.mock.calls[0]![2] as { params: unknown }).params).toEqual({ hoja: 0 })
  })

  it('la importación lleva la misma hoja que se previsualizó', async () => {
    post.mockResolvedValue({ data: {} })
    await importarPoblacion(700, {
      archivo: XLSX,
      hoja: 0,
      filaHeader: 3,
      colNumeroFila: 0,
      colCodigo: 1,
      colCliente: 2,
      colSaldo: 3,
    })
    expect((post.mock.calls[0]![2] as { params: Record<string, unknown> }).params.hoja).toBe(0)
  })

  /** Una columna que el Excel no tiene no viaja: el backend la trata como ausente. */
  it('no manda las columnas que el Excel no tiene', async () => {
    post.mockResolvedValue({ data: {} })
    await importarPoblacion(700, {
      archivo: XLSX,
      filaHeader: 7,
      colNumeroFila: null,
      colCodigo: null,
      colCliente: 5,
      colSaldo: 10,
    })
    const params = (post.mock.calls[0]![2] as { params: Record<string, unknown> }).params
    expect(params).not.toHaveProperty('colNumeroFila')
    expect(params).not.toHaveProperty('colCodigo')
    expect(params.colCliente).toBe(5)
    expect(params.colSaldo).toBe(10)
  })

  it('la importación manda el mapeo como query params y el archivo en el multipart', async () => {
    post.mockResolvedValue({ data: {} })
    await importarPoblacion(700, {
      archivo: XLSX,
      filaHeader: 3,
      colNumeroFila: 0,
      colCodigo: 1,
      colCliente: 2,
      colSaldo: 3,
      nombrePoblacion: 'Cuentas por cobrar',
    })

    const [url, body, config] = post.mock.calls[0]!
    expect(url).toBe('/fases/700/muestreo/poblacion')
    expect((body as FormData).get('archivo')).toBe(XLSX)
    expect((config as { params: unknown }).params).toEqual({
      filaHeader: 3,
      colNumeroFila: 0,
      colCodigo: 1,
      colCliente: 2,
      colSaldo: 3,
      nombrePoblacion: 'Cuentas por cobrar',
    })
  })

  /**
   * La columna A es el índice 0, y `filaHeader` puede ser 0 si la cabecera está
   * en la primera fila. Un `if (valor)` los habría descartado por falsedad.
   */
  it('no pierde los índices en cero', async () => {
    post.mockResolvedValue({ data: {} })
    await importarPoblacion(700, {
      archivo: XLSX,
      filaHeader: 0,
      colNumeroFila: 0,
      colCodigo: 1,
      colCliente: 2,
      colSaldo: 3,
    })

    const params = (post.mock.calls[0]![2] as { params: Record<string, unknown> }).params
    expect(params.filaHeader).toBe(0)
    expect(params.colNumeroFila).toBe(0)
    expect(params).not.toHaveProperty('nombrePoblacion')
  })

  it('la población se pide paginada', async () => {
    get.mockResolvedValue({ data: {} })
    await getPoblacion(700, { page: 2, size: 20 })

    const [url, config] = get.mock.calls[0]!
    expect(url).toBe('/fases/700/muestreo/poblacion')
    expect((config as { params: unknown }).params).toEqual({ page: 2, size: 20 })
  })

  /**
   * Reemplazo completo del conjunto: mandar `[]` **desmarca todo**, y es un uso
   * legítimo. Por eso la lista viaja siempre, incluso vacía.
   */
  it('las partidas específicas se mandan como lista completa', async () => {
    post.mockResolvedValue({ data: null })
    await guardarPartidasEspecificas(700, [5, 9])
    expect(post.mock.calls[0]![1]).toEqual({ poblacionElementoIds: [5, 9] })

    post.mockClear()
    post.mockResolvedValue({ data: null })
    await guardarPartidasEspecificas(700, [])
    expect(post.mock.calls[0]![1]).toEqual({ poblacionElementoIds: [] })
  })

  it('configuración, ejecución, resultado y confirmación cuelgan de la fase', async () => {
    get.mockResolvedValue({ data: {} })
    post.mockResolvedValue({ data: [] })

    await getConfiguracion(700)
    expect(get.mock.calls[0]![0]).toBe('/fases/700/muestreo')

    await ejecutarMuestreo(700)
    expect(post.mock.calls[0]![0]).toBe('/fases/700/muestreo/ejecutar')

    await getResultado(700)
    expect(get.mock.calls[1]![0]).toBe('/fases/700/muestreo/resultado')

    await confirmarMuestreo(700)
    expect(post.mock.calls[1]![0]).toBe('/fases/700/muestreo/confirmar')
  })
})
