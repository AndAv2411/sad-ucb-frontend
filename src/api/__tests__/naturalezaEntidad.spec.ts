import { describe, expect, it, vi } from 'vitest'

/**
 * Cliente de la sub-fase 1.2 — Naturaleza de la entidad.
 *
 * Mismo contrato que 1.1: el recurso cuelga de la **fase**, no del proyecto, y
 * el `GET` responde 200 con los campos en `null` cuando todavía no se llenó —
 * nunca 404. La pantalla lo trata como formulario en blanco.
 */
type Respuesta = Promise<{ data: unknown }>

const get = vi.fn<(url: string) => Respuesta>()
const put = vi.fn<(url: string, body?: unknown) => Respuesta>()

vi.mock('@/api/http', () => ({
  http: {
    get: (...a: [string]) => get(...a),
    put: (...a: [string, unknown?]) => put(...a),
  },
}))

const { getNaturalezaEntidad, guardarNaturalezaEntidad } = await import('@/api/naturalezaEntidad')

describe('api/naturalezaEntidad', () => {
  /** Cuelga de /fases/{id}, no de /proyectos/{id}: es otra jerarquía. */
  it('lee el contenido por id de FASE', async () => {
    get.mockResolvedValue({ data: {} })
    await getNaturalezaEntidad(212)
    expect(get).toHaveBeenCalledWith('/fases/212/naturaleza-entidad')
  })

  it('guarda con PUT sobre la misma ruta', async () => {
    put.mockResolvedValue({ data: {} })
    const body = {
      actividadPrincipal: 'Comercialización de insumos agrícolas',
      estructuraPropiedad: null,
      principalesClientes: null,
      version: null,
    }
    await guardarNaturalezaEntidad(212, body)

    const [url, enviado] = put.mock.calls[0]!
    expect(url).toBe('/fases/212/naturaleza-entidad')
    expect(enviado).toEqual(body)
  })

  /**
   * Los tres campos viajan siempre, incluso en `null`. El `PUT` es reemplazo
   * completo: omitir uno lo dejaría sin valor en la base, no lo conservaría.
   */
  it('manda los tres campos aunque estén vacíos', async () => {
    put.mockResolvedValue({ data: {} })
    await guardarNaturalezaEntidad(5, {
      actividadPrincipal: null,
      estructuraPropiedad: null,
      principalesClientes: null,
      version: null,
    })
    expect(Object.keys(put.mock.calls[0]![1] as object).sort()).toEqual([
      'actividadPrincipal',
      'estructuraPropiedad',
      'principalesClientes',
      'version',
    ])
  })
})
