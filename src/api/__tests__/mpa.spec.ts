import { describe, expect, it, vi } from 'vitest'

/**
 * Cliente del MPA (sub-fase 5.2). Las tres operaciones cuelgan de la **fase**,
 * no del proyecto.
 */
type Respuesta = Promise<{ data: unknown }>

const get = vi.fn<(url: string) => Respuesta>()
const post = vi.fn<(url: string, body?: unknown) => Respuesta>()
const descargar = vi.fn<(url: string, nombre?: string) => Promise<void>>()

// Los topes de tiempo también se exportan desde `@/api/http`: un mock que solo
// devuelva `http` rompe cualquier módulo que los importe.
vi.mock('@/api/http', () => ({
  TIMEOUT_MS: 30_000,
  TIMEOUT_ARCHIVOS_MS: 300_000,
  http: { get: (...a: [string]) => get(...a), post: (...a: [string, unknown?]) => post(...a) },
}))
vi.mock('@/api/descargas', () => ({
  descargarArchivo: (...a: [string, string?]) => descargar(...a),
}))

const { getMpa, descargarBorradorMpa, subirMpaFinal } = await import('@/api/mpa')

describe('api/mpa', () => {
  it('lee el estado por id de fase', async () => {
    get.mockResolvedValue({ data: { bloqueado: false, fechaBloqueo: null } })
    await getMpa(794)
    expect(get).toHaveBeenCalledWith('/fases/794/mpa')
  })

  /** El `.docx` exige el header Authorization: va por Blob, no por `<a href>`. */
  it('descarga el borrador pasando por el helper de descargas', async () => {
    descargar.mockResolvedValue(undefined)
    await descargarBorradorMpa(794)
    expect(descargar).toHaveBeenCalledWith('/fases/794/mpa/borrador', 'mpa-borrador.docx')
  })

  it('sube la versión final como multipart con el campo `archivo`', async () => {
    // Subir ya no bloquea (2026-09-16): lo bloquea preparar la sub-fase.
    post.mockResolvedValue({ data: { bloqueado: false, fechaBloqueo: null } })
    const archivo = new File(['x'], 'mpa-final.pdf', { type: 'application/pdf' })

    await subirMpaFinal(794, archivo)

    const [url, body] = post.mock.calls[0]!
    expect(url).toBe('/fases/794/mpa/final')
    expect(body).toBeInstanceOf(FormData)
    expect((body as FormData).get('archivo')).toBe(archivo)
  })
})
