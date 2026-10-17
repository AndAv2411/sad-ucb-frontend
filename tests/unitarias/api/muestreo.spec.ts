import { beforeEach, describe, expect, it, vi } from 'vitest'

/**
 * Cliente del muestreo (4.2, backend V39): varios muestreos por sub-fase, cada uno con su id.
 *
 * Lo que más importa fijar es el **mapeo de columnas**: viaja como query params y el multipart
 * lleva solo el archivo. Si un parámetro se perdiera, la población se importaría con los campos
 * corridos sin ningún error. Desde V39 el saldo también es opcional.
 */
type Respuesta = Promise<{ data: unknown }>

const get = vi.fn<(url: string, config?: unknown) => Respuesta>()
const post = vi.fn<(url: string, body?: unknown, config?: unknown) => Respuesta>()
const put = vi.fn<(url: string, body?: unknown) => Respuesta>()
const del = vi.fn<(url: string) => Respuesta>()

vi.mock('@/api/http', () => ({
  TIMEOUT_MS: 30_000,
  TIMEOUT_ARCHIVOS_MS: 300_000,
  http: {
    get: (...a: [string, unknown?]) => get(...a),
    post: (...a: [string, unknown?, unknown?]) => post(...a),
    put: (...a: [string, unknown?]) => put(...a),
    delete: (a: string) => del(a),
  },
}))
const descargarArchivo = vi.fn<(url: string, nombre?: string) => Promise<void>>()
vi.mock('@/api/descargas', () => ({ descargarArchivo: (u: string, n?: string) => descargarArchivo(u, n) }))

const api = await import('@/api/muestreo')

beforeEach(() => {
  for (const f of [get, post, put, del]) {
    f.mockReset()
    f.mockResolvedValue({ data: {} })
  }
})

const archivo = new File(['x'], 'cartera.xlsx')

describe('api/muestreo', () => {
  it('la lista y el alta cuelgan de la sub-fase', async () => {
    await api.listarMuestreos(42)
    await api.crearMuestreo(42, 'Inventarios')
    expect(get).toHaveBeenCalledWith('/fases/42/muestreos')
    expect(post).toHaveBeenCalledWith('/fases/42/muestreos', { nombre: 'Inventarios' })
  })

  it('la vista previa es por sub-fase y no lleva mapeo', async () => {
    await api.vistaPreviaPoblacion(42, archivo, 0, 31)
    const [url, , config] = post.mock.calls[0]!
    expect(url).toBe('/fases/42/muestreos/vista-previa')
    expect((config as { params: unknown }).params).toEqual({ hoja: 0, desdeFila: 31 })
  })

  it('importa al muestreo, con el mapeo en query params; sin saldo, no lo manda', async () => {
    await api.importarPoblacion(7, {
      archivo,
      filaHeader: 3,
      colNumeroFila: 0,
      colCodigo: null,
      colCliente: 4,
      colSaldo: null,
      hoja: 1,
      nombrePoblacion: 'Cartera',
    })
    const [url, form, config] = post.mock.calls[0]!
    expect(url).toBe('/muestreos/7/poblacion')
    expect((form as FormData).get('archivo')).toBe(archivo)
    // La columna A es el índice 0: no se pierde. Las que el Excel no tiene no viajan.
    expect((config as { params: unknown }).params).toEqual({
      filaHeader: 3,
      colNumeroFila: 0,
      colCliente: 4,
      hoja: 1,
      nombrePoblacion: 'Cartera',
    })
  })

  it('población, partidas, observaciones, configuración, sorteo y resultado cuelgan del muestreo', async () => {
    await api.getPoblacion(7, { page: 2 })
    await api.guardarPartidasEspecificas(7, [1, 2])
    await api.getObservaciones(7)
    await api.getMuestreo(7)
    await api.ejecutarMuestreo(7)
    await api.getResultado(7)
    await api.borrarMuestreo(7)
    expect(get).toHaveBeenCalledWith('/muestreos/7/poblacion', { params: { page: 2, size: 20 } })
    expect(post).toHaveBeenCalledWith('/muestreos/7/partidas-especificas', { poblacionElementoIds: [1, 2] })
    expect(get).toHaveBeenCalledWith('/muestreos/7/observaciones')
    expect(get).toHaveBeenCalledWith('/muestreos/7')
    expect(post).toHaveBeenCalledWith('/muestreos/7/ejecutar')
    expect(get).toHaveBeenCalledWith('/muestreos/7/resultado')
    expect(del).toHaveBeenCalledWith('/muestreos/7')
  })

  /**
   * Los filtros por columna (2026-10-02, B6): cada uno viaja como `filtro=columna:modo:valor`, repetido y sin corchetes
   * —axios, por defecto, manda `filtro[]=…` y Spring no lo reconoce—. El orden, solo si se eligió una columna.
   */
  it('la población filtrada y ordenada manda los filtros repetidos y sin corchetes', async () => {
    await api.getPoblacion(7, {
      page: 0,
      size: 50,
      ordenarPor: 'c5',
      direccion: 'DESC',
      filtros: [
        { columna: 'c5', modo: 'MAYOR_O_IGUAL', valor: '10000' },
        { columna: 'c1', modo: 'CONTIENE', valor: 'a:b' },
      ],
    })
    expect(get).toHaveBeenLastCalledWith('/muestreos/7/poblacion', {
      params: {
        page: 0,
        size: 50,
        ordenarPor: 'c5',
        direccion: 'DESC',
        filtro: ['c5:MAYOR_O_IGUAL:10000', 'c1:CONTIENE:a:b'],
      },
      paramsSerializer: { indexes: null },
    })

    await api.getPoblacion(7, { page: 1, size: 20, ordenarPor: null, filtros: [] })
    expect(get).toHaveBeenLastCalledWith('/muestreos/7/poblacion', { params: { page: 1, size: 20 } })
  })

  it('las observaciones se descargan en .txt con el header de sesión (vía Blob)', async () => {
    await api.descargarObservaciones(7, 'cartera')
    expect(descargarArchivo).toHaveBeenCalledWith('/muestreos/7/observaciones.txt', 'observaciones-cartera.txt')
  })
})
