import { describe, expect, it, vi } from 'vitest'

/**
 * Cliente del diccionario de documentos.
 *
 * Dos cosas que este test existe para que no se rompan en silencio:
 *
 * 1. **Siempre se manda un cuerpo multipart**, incluso para un `VIDEO` que no
 *    lleva archivo. El endpoint declara `multipart/form-data`: sin cuerpo la
 *    petición se rechaza por Content-Type y nunca se ve el motivo real.
 * 2. La descarga **no usa el campo `url`** de la respuesta: ese valor ya trae el
 *    prefijo `/api/v1`, que también está en el `baseURL` de axios.
 */
type Respuesta = Promise<{ data: unknown }>

const get = vi.fn<(url: string, config?: unknown) => Respuesta>()
const post = vi.fn<(url: string, body?: unknown, config?: unknown) => Respuesta>()
const del = vi.fn<(url: string, config?: unknown) => Respuesta>()
const put = vi.fn<(url: string, body?: unknown) => Respuesta>()
const descargar = vi.fn<(url: string, nombre?: string) => Promise<void>>()

// Los topes de tiempo también se exportan desde `@/api/http`: un mock que solo
// devuelva `http` rompe cualquier módulo que los importe.
vi.mock('@/api/http', () => ({
  TIMEOUT_MS: 30_000,
  TIMEOUT_ARCHIVOS_MS: 300_000,
  TIMEOUT_IA_MS: 360_000,
  http: {
    get: (...a: [string, unknown?]) => get(...a),
    post: (...a: [string, unknown?, unknown?]) => post(...a),
    delete: (...a: [string, unknown?]) => del(...a),
    put: (...a: [string, unknown?]) => put(...a),
  },
}))
vi.mock('@/api/descargas', () => ({
  descargarArchivo: (...a: [string, string?]) => descargar(...a),
}))

const {
  listarDiccionario,
  crearDocumento,
  actualizarDocumento,
  borrarDocumento,
  descargarDocumento,
  incorporarAIa,
  retirarDeIa,
} = await import('@/api/diccionario')

describe('api/diccionario', () => {
  it('lista sin filtro y con filtro de categoría', async () => {
    get.mockResolvedValue({ data: [] })

    await listarDiccionario()
    expect(get.mock.calls[0]![1]).toEqual({ params: {} })

    await listarDiccionario('VIDEO')
    expect(get.mock.calls[1]![1]).toEqual({ params: { categoria: 'VIDEO' } })
  })

  it('un DOCUMENTO manda el archivo en el multipart y el resto como query params', async () => {
    post.mockResolvedValue({ data: { id: 1 } })
    const archivo = new File(['x'], 'plantilla.pdf', { type: 'application/pdf' })

    await crearDocumento({
      categoria: 'DOCUMENTO',
      nombre: 'Plantilla MPA',
      descripcion: 'Plantillas',
      archivo,
    })

    const [url, body, config] = post.mock.calls[0]!
    expect(url).toBe('/diccionario')
    expect((config as { params: unknown }).params).toEqual({
      categoria: 'DOCUMENTO',
      nombre: 'Plantilla MPA',
      descripcion: 'Plantillas',
    })
    expect(body).toBeInstanceOf(FormData)
    expect((body as FormData).get('archivo')).toBe(archivo)
  })

  /**
   * Un VIDEO no tiene archivo, pero la petición igual tiene que ser multipart:
   * con `undefined` como cuerpo el backend la rechaza por Content-Type antes de
   * validar nada.
   */
  it('un VIDEO manda un FormData vacío, no un cuerpo ausente', async () => {
    post.mockResolvedValue({ data: { id: 2 } })

    await crearDocumento({
      categoria: 'VIDEO',
      nombre: 'Cómo llenar el MPA',
      descripcion: null,
      url: 'https://youtu.be/abc',
    })

    const [, body, config] = post.mock.calls[0]!
    expect(body).toBeInstanceOf(FormData)
    expect((body as FormData).has('archivo')).toBe(false)
    expect((config as { params: unknown }).params).toEqual({
      categoria: 'VIDEO',
      nombre: 'Cómo llenar el MPA',
      url: 'https://youtu.be/abc',
    })
  })

  it('omite descripcion y url cuando vienen vacías, en vez de mandarlas nulas', async () => {
    post.mockResolvedValue({ data: {} })
    await crearDocumento({ categoria: 'DOCUMENTO', nombre: 'X', descripcion: null, url: null })
    expect((post.mock.calls[0]![2] as { params: unknown }).params).toEqual({
      categoria: 'DOCUMENTO',
      nombre: 'X',
    })
  })

  /**
   * La descripción va en el cuerpo y no en la URL. Medido contra el backend: una
   * URL de más de ~8 KB responde 400, y 5.000 caracteres llenos de tildes o
   * saltos de línea ocupan hasta 30 KB codificados.
   */
  it('la descripción viaja en el cuerpo multipart, no en la URL', async () => {
    post.mockResolvedValue({ data: {} })
    const detalle = 'Identificación de riesgos. '.repeat(150)
    await crearDocumento({
      categoria: 'DOCUMENTO',
      nombre: 'NIA 315',
      descripcion: 'Normativa',
      detalle,
      archivo: new File(['x'], 'nia.pdf'),
      url: null,
    })
    const [, body, config] = post.mock.calls[0]!
    expect((body as FormData).get('detalle')).toBe(detalle)
    expect((config as { params: Record<string, unknown> }).params).not.toHaveProperty('detalle')
  })

  it('sin descripción no manda el campo', async () => {
    post.mockResolvedValue({ data: {} })
    await crearDocumento({ categoria: 'VIDEO', nombre: 'V', descripcion: null, url: 'https://x.com' })
    expect((post.mock.calls[0]![1] as FormData).has('detalle')).toBe(false)
  })

  it('editar hace un PUT con JSON al documento, sin archivo', async () => {
    put.mockResolvedValue({ data: { id: 7 } })
    const datos = { nombre: 'NIA 315 Revisada', descripcion: 'Normativa', detalle: 'v2019', url: null }
    await actualizarDocumento(7, datos)
    expect(put).toHaveBeenCalledWith('/diccionario/7', datos)
  })

  it('borra por id', async () => {
    del.mockResolvedValue({ data: undefined })
    await borrarDocumento(9)
    expect(del).toHaveBeenCalledWith('/diccionario/9')
  })

  /** Con `doc.url` la ruta quedaría `/api/v1/api/v1/diccionario/4/download`. */
  it('descarga armando la ruta relativa al baseURL, no la url de la respuesta', async () => {
    descargar.mockResolvedValue(undefined)
    await descargarDocumento({ id: 4, nombre: 'Plantilla MPA' })
    expect(descargar).toHaveBeenCalledWith('/diccionario/4/download', 'Plantilla MPA')
  })

  /**
   * Indexar dura lo que tarde el servicio de IA —el backend responde recién al
   * terminar—, así que no puede ir con el tope general de 30 s: cortaría una
   * indexación que iba bien y el usuario no sabría en qué quedó.
   */
  it('incorporar a la IA va a /ia con el tope largo y devuelve el documento actualizado', async () => {
    post.mockResolvedValue({ data: { id: 3, estadoIa: 'INDEXADO', fragmentosIa: 42 } })

    const actualizado = await incorporarAIa(3)

    const [url, body, config] = post.mock.lastCall!
    expect(url).toBe('/diccionario/3/ia')
    expect(body).toBeUndefined()
    expect((config as { timeout: number }).timeout).toBe(360_000)
    expect(actualizado).toEqual({ id: 3, estadoIa: 'INDEXADO', fragmentosIa: 42 })
  })

  /** Un DELETE a `/diccionario/{id}` borraría el documento entero, no solo su lugar en la IA. */
  it('retirar de la IA borra en /ia, no el documento', async () => {
    del.mockResolvedValue({ data: { id: 3, estadoIa: null, fragmentosIa: null } })

    await retirarDeIa(3)

    const [url, config] = del.mock.lastCall!
    expect(url).toBe('/diccionario/3/ia')
    expect((config as { timeout: number }).timeout).toBe(360_000)
  })
})
