import { describe, expect, it, vi } from 'vitest'

/**
 * Cliente de hallazgos. Lo que hay que no romper es la **asimetría de rutas**:
 * listar y crear cuelgan del proyecto, pero editar y borrar van por el id del
 * hallazgo suelto.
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

const { listarHallazgos, crearHallazgo, actualizarHallazgo, borrarHallazgo, aceptarHallazgo, rechazarHallazgo } =
  await import(
  '@/api/hallazgos'
)

const campos = {
  condicion: 'Faltan conciliaciones',
  criterio: 'NIA 500',
  causa: null,
  efecto: null,
  recomendacion: null,
  impacto: 'ALTO' as const,
  debilidadControlInterno: true,
}

describe('api/hallazgos', () => {
  it('lista y crea colgando del proyecto', async () => {
    get.mockResolvedValue({ data: [] })
    post.mockResolvedValue({ data: {} })

    await listarHallazgos(73)
    expect(get).toHaveBeenCalledWith('/proyectos/73/hallazgos')

    await crearHallazgo(73, campos)
    expect(post).toHaveBeenCalledWith('/proyectos/73/hallazgos', campos)
  })

  it('edita y borra por el id del hallazgo, sin el proyecto en la ruta', async () => {
    put.mockResolvedValue({ data: {} })
    del.mockResolvedValue({ data: undefined })

    await actualizarHallazgo(12, { ...campos, version: 'v1' })
    expect(put).toHaveBeenCalledWith('/hallazgos/12', { ...campos, version: 'v1' })

    await borrarHallazgo(12)
    expect(del).toHaveBeenCalledWith('/hallazgos/12')
  })

  /**
   * Los cinco campos se mandan siempre: omitir uno en el PUT lo dejaría sin tocar. Y la versión (V64), el impacto y la
   * marca de debilidad (V67).
   */
  it('manda los cinco campos aunque estén en null, con la versión', async () => {
    put.mockResolvedValue({ data: {} })
    await actualizarHallazgo(3, { ...campos, version: 'v1' })
    expect(Object.keys(put.mock.lastCall![1] as object).sort()).toEqual([
      'causa',
      'condicion',
      'criterio',
      'debilidadControlInterno',
      'efecto',
      'impacto',
      'recomendacion',
      'version',
    ])
  })

  it('acepta y rechaza por el id del hallazgo, con la versión (V64)', async () => {
    post.mockResolvedValue({ data: {} })
    await aceptarHallazgo(12, 'v2')
    expect(post).toHaveBeenCalledWith('/hallazgos/12/aceptar', { version: 'v2' })
    await rechazarHallazgo(12, 'No aplica', 'v2')
    expect(post).toHaveBeenCalledWith('/hallazgos/12/rechazar', { motivo: 'No aplica', version: 'v2' })
  })
})
