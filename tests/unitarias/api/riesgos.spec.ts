import { describe, expect, it, vi } from 'vitest'

/**
 * Matriz de riesgos (sub-fase 4.3).
 *
 * Dos cosas que este cliente tiene que respetar del contrato: listar y crear
 * cuelgan de la **fase**, mientras que editar y borrar cuelgan del **riesgo**;
 * y `puntuacion` **nunca se envía** — es una columna generada del backend
 * (`impacto × probabilidad`), así que mandarla sería inventar un dato que el
 * servidor ignora.
 */
type Respuesta = Promise<{ data: unknown }>

const get = vi.fn<(url: string) => Respuesta>()
const post = vi.fn<(url: string, body?: unknown) => Respuesta>()
const put = vi.fn<(url: string, body?: unknown) => Respuesta>()
const del = vi.fn<(url: string) => Respuesta>()

vi.mock('@/api/http', () => ({
  http: {
    get: (...a: [string]) => get(...a),
    post: (...a: [string, unknown?]) => post(...a),
    put: (...a: [string, unknown?]) => put(...a),
    delete: (...a: [string]) => del(...a),
  },
}))

const { listarRiesgos, crearRiesgo, actualizarRiesgo, borrarRiesgo, getMapaCalor } =
  await import('@/api/riesgos')

const RIESGO = {
  descripcion: 'Subvaluación de inventarios',
  cicloId: 7,
  manejoRiesgo: 'MITIGAR' as const,
  impacto: 5,
  probabilidad: 3,
  estrategiaControl: null,
  comentarios: null,
  justificacionNivel: null,
  referenciaNia: 'NIA 315',
  riesgoControl: 'MODERADO' as const,
  riesgoDeteccion: 'MODERADO' as const,
}

describe('api/riesgos', () => {
  it('lista y crea colgando de la fase', async () => {
    get.mockResolvedValue({ data: [] })
    post.mockResolvedValue({ data: {} })

    await listarRiesgos(500)
    await crearRiesgo(500, RIESGO)

    expect(get.mock.calls[0]![0]).toBe('/fases/500/riesgos')
    expect(post.mock.calls[0]![0]).toBe('/fases/500/riesgos')
  })

  /** El mapa de calor es un sub-recurso de los riesgos de la fase. */
  it('pide el mapa de calor de la fase', async () => {
    get.mockResolvedValue({ data: [] })
    await getMapaCalor(500)
    expect(get).toHaveBeenCalledWith('/fases/500/riesgos/mapa-calor', { params: undefined })
  })

  /** Un mapa por ciclo (2026-09-30): el filtro lo hace el backend. */
  it('pide el mapa de calor de un solo ciclo', async () => {
    get.mockResolvedValue({ data: [] })
    await getMapaCalor(500, 7)
    expect(get).toHaveBeenCalledWith('/fases/500/riesgos/mapa-calor', { params: { cicloId: 7 } })
  })

  it('edita y borra por id de riesgo, sin la fase en la ruta', async () => {
    put.mockResolvedValue({ data: {} })
    del.mockResolvedValue({ data: null })

    await actualizarRiesgo(88, RIESGO)
    await borrarRiesgo(88)

    expect(put.mock.calls[0]![0]).toBe('/riesgos/88')
    expect(del).toHaveBeenCalledWith('/riesgos/88')
  })

  /**
   * Si alguien agregara `puntuacion` al cuerpo, el backend la ignoraría y la UI
   * podría acabar mostrando un número que nadie calculó. Este test lo fija.
   */
  it('no manda puntuacion: la calcula el backend', async () => {
    post.mockResolvedValue({ data: {} })
    await crearRiesgo(500, RIESGO)
    expect(post.mock.calls[0]![1]).not.toHaveProperty('puntuacion')
  })

  /**
   * Mismo criterio con el modelo de riesgo: el de control y el de detección se mandan, pero el
   * inherente y el de incorrección material los deriva el backend.
   */
  it('manda el riesgo de control y el de detección, no los derivados', async () => {
    post.mockResolvedValue({ data: {} })
    await crearRiesgo(500, RIESGO)

    const body = post.mock.calls[0]![1] as Record<string, unknown>
    expect(body.riesgoControl).toBe('MODERADO')
    expect(body.riesgoDeteccion).toBe('MODERADO')
    expect(body).not.toHaveProperty('riesgoInherente')
    expect(body).not.toHaveProperty('riesgoIncorreccionMaterial')
  })

  /** Un riesgo se puede anotar antes de evaluarlo: impacto y probabilidad nulos. */
  it('acepta un riesgo sin evaluar', async () => {
    post.mockResolvedValue({ data: {} })
    await crearRiesgo(500, { ...RIESGO, impacto: null, probabilidad: null })

    const body = post.mock.calls[0]![1] as Record<string, unknown>
    expect(body.impacto).toBeNull()
    expect(body.probabilidad).toBeNull()
  })
})
