import { describe, expect, it, vi } from 'vitest'

/**
 * Cliente de la sub-fase 1.1 — Entorno externo (Figura 21).
 *
 * El recurso cuelga de la **fase**, no del proyecto, y el `GET` responde 200 con
 * los campos en `null` cuando todavía no se llenó — nunca 404.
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

const { getEntornoExterno, guardarEntornoExterno } = await import('@/api/entornoExterno')

const vacio = {
  sectorEconomico: null,
  marcoRegulatorio: null,
  marcoNormativo: null,
  factoresEconomicosActuales: null,
  objetivosEstrategias: null,
  competidores: [],
  version: null,
}

describe('api/entornoExterno', () => {
  it('lee el contenido por id de FASE', async () => {
    get.mockResolvedValue({ data: {} })
    await getEntornoExterno(212)
    expect(get).toHaveBeenCalledWith('/fases/212/entorno-externo')
  })

  /**
   * Fija el contrato del 2026-09-19: `marcoRegulatorioEspecifico` se partió en
   * `marcoRegulatorio` + `marcoNormativo` y se sumó `objetivosEstrategias`. El
   * backend ignora en silencio una clave que no conoce y responde 200, así que
   * mandar el nombre viejo vaciaría el campo sin ningún error visible: este
   * `Object.keys` es lo que impide que eso vuelva a pasar sin que nadie se entere.
   */
  it('manda todos los campos del contrato, aunque estén vacíos', async () => {
    put.mockResolvedValue({ data: {} })
    await guardarEntornoExterno(5, vacio)

    const [url, enviado] = put.mock.calls[0]!
    expect(url).toBe('/fases/5/entorno-externo')
    expect(Object.keys(enviado as object).sort()).toEqual([
      'competidores',
      'factoresEconomicosActuales',
      'marcoNormativo',
      'marcoRegulatorio',
      'objetivosEstrategias',
      'sectorEconomico',
      'version',
    ])
  })

  /** La lista de competidores es reemplazo completo: viaja entera en cada PUT. */
  it('guarda la lista de competidores tal como se le pasa', async () => {
    put.mockResolvedValue({ data: {} })
    const body = {
      ...vacio,
      marcoRegulatorio: 'Ley 393 y circulares de ASFI',
      marcoNormativo: 'NIIF para las PYMES',
      competidores: [{ razonSocial: 'Competidor A', orden: 1 }],
    }
    await guardarEntornoExterno(7, body)
    expect(put.mock.calls[0]![1]).toEqual(body)
  })
})
