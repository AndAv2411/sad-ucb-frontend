import { describe, expect, it, vi } from 'vitest'
import { AxiosError, AxiosHeaders } from 'axios'

/**
 * Descarga de archivos que exigen el header `Authorization`.
 *
 * Lo que se fija acá es el nombre con el que se guarda el archivo. Importa por
 * los documentos del diccionario **anteriores a la migración V14** del backend:
 * esos no guardaron el nombre del archivo original, así que su
 * `Content-Disposition` trae el nombre del registro a secas, sin extensión, y
 * sin ella Windows no sabe con qué abrirlo.
 */
type Respuesta = Promise<{ data: Blob; headers: Record<string, string> }>

const get = vi.fn<(url: string, config?: unknown) => Respuesta>()

vi.mock('@/api/http', () => ({
  http: { get: (...a: [string, unknown?]) => get(...a) },
  // El mock refleja la forma real del módulo: `descargarArchivo` importa el
  // tope de archivos desde acá.
  TIMEOUT_MS: 30_000,
  TIMEOUT_ARCHIVOS_MS: 300_000,
}))

const { descargarArchivo } = await import('@/api/descargas')

/** Nombre con el que el navegador habría guardado el archivo. */
async function nombreDescargado(
  headers: Record<string, string>,
  tipo: string,
  nombrePorDefecto?: string,
): Promise<string> {
  get.mockResolvedValue({ data: new Blob(['x'], { type: tipo }), headers })
  const click = vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => {})
  try {
    await descargarArchivo('/lo-que-sea', nombrePorDefecto)
    const link = click.mock.instances[0] as HTMLAnchorElement
    return link.download
  } finally {
    click.mockRestore()
  }
}

describe('api/descargas', () => {
  it('usa el nombre del Content-Disposition cuando lo hay', async () => {
    expect(
      await nombreDescargado(
        { 'content-disposition': 'attachment; filename="cuestionario.pdf"' },
        'application/pdf',
      ),
    ).toBe('cuestionario.pdf')
  })

  it('decodifica el nombre en UTF-8 cuando viene en esa forma', async () => {
    expect(
      await nombreDescargado(
        { 'content-disposition': "attachment; filename*=UTF-8''an%C3%A1lisis.pdf" },
        'application/pdf',
      ),
    ).toBe('análisis.pdf')
  })

  it('cae al nombre por defecto si no viene el header', async () => {
    expect(await nombreDescargado({}, 'application/pdf', 'mpa-borrador.docx')).toBe(
      'mpa-borrador.docx',
    )
  })

  /** El caso de los registros viejos del diccionario: `filename="Plantilla de MPA"`. */
  it('completa la extensión según el tipo real cuando el nombre no la trae', async () => {
    expect(
      await nombreDescargado(
        { 'content-disposition': 'attachment; filename="Plantilla de MPA"' },
        'application/pdf',
      ),
    ).toBe('Plantilla de MPA.pdf')

    expect(await nombreDescargado({ 'content-disposition': 'attachment; filename="MPA"' },
      'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
    )).toBe('MPA.docx')
  })

  it('tolera que el content-type traiga parámetros', async () => {
    expect(
      await nombreDescargado(
        { 'content-disposition': 'attachment; filename="Norma"', 'content-type': 'application/pdf' },
        'application/pdf;charset=UTF-8',
      ),
    ).toBe('Norma.pdf')
  })

  /** Solo agrega: un nombre que ya parece tener extensión se respeta tal cual. */
  it('no toca el nombre si ya termina en algo que parece una extensión', async () => {
    expect(
      await nombreDescargado(
        { 'content-disposition': 'attachment; filename="informe.xlsx"' },
        'application/pdf',
      ),
    ).toBe('informe.xlsx')
  })

  it('deja el nombre como está si el tipo no se reconoce', async () => {
    expect(
      await nombreDescargado(
        { 'content-disposition': 'attachment; filename="Sin tipo"' },
        'application/octet-stream',
      ),
    ).toBe('Sin tipo')
  })

  /**
   * Un archivo de 25 MB no baja en los 30 s del tope general. Si alguien quita
   * este `timeout` en una refactorización, las descargas grandes empiezan a
   * cortarse a la mitad y el síntoma no apunta para nada a la causa.
   */
  it('pide la descarga con el timeout largo, no con el general', async () => {
    get.mockResolvedValue({ data: new Blob(['x']), headers: {} })
    const click = vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => {})
    try {
      await descargarArchivo('/evidencias/1/download')
    } finally {
      click.mockRestore()
    }
    const config = get.mock.calls[0]![1] as { timeout?: number }
    // Se afirma "un tope largo", no un número exacto: el valor puede subir o
    // bajar legítimamente, lo que no puede es quedarse en el general de 30 s.
    expect(config.timeout).toBeGreaterThan(60_000)
  })

  /**
   * El cliente HTTP pide `application/json` por defecto. Con ese encabezado, el .txt de observaciones del muestreo
   * respondía 500 (el endpoint declaraba su tipo): la descarga andaba con curl y no desde el botón. Para descargar se
   * acepta cualquier tipo.
   */
  it('pide el archivo aceptando cualquier tipo, no solo JSON', async () => {
    await nombreDescargado({}, 'text/plain', 'observaciones.txt')
    const config = get.mock.calls[get.mock.calls.length - 1]![1] as { headers?: Record<string, string> }
    expect(config.headers?.Accept).toBe('*/*')
  })

  /**
   * Con `responseType: 'blob'` el error del servidor también llega como Blob. Sin leerlo, el aviso decía "Error" a
   * secas en vez del motivo.
   */
  it('un error del servidor llega con su ProblemDetail leído', async () => {
    const error = new AxiosError('fallo', '409')
    error.response = {
      status: 409,
      data: new Blob([JSON.stringify({ status: 409, title: 'Sin sorteo', detail: 'Todavía no se sorteó.' })], {
        type: 'application/problem+json',
      }),
      statusText: '',
      headers: {},
      config: { headers: new AxiosHeaders() },
    }
    get.mockRejectedValue(error)

    const lanzado = await descargarArchivo('/muestreos/7/resultado.xlsx').catch((e: unknown) => e)

    expect((lanzado as AxiosError).response?.data).toEqual({
      status: 409,
      title: 'Sin sorteo',
      detail: 'Todavía no se sorteó.',
    })
  })
})

