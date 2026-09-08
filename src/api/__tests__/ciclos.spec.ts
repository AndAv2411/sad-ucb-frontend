import { describe, expect, it, vi } from 'vitest'

/**
 * Catálogo de ciclos de auditoría (Compras, Ventas, Nómina…).
 *
 * Lo importante del contrato es que el catálogo es **del proyecto**, no de una
 * sub-fase: listar y crear cuelgan de `/proyectos/{id}/ciclos`, mientras que
 * editar y borrar cuelgan de `/ciclos/{id}`. Si el catálogo fuera por pantalla,
 * se rompería el emparejamiento entre el cuestionario de 3.1 y el flujograma de
 * 3.2, que se relacionan por `evidencia.cicloId`.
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

const { listarCiclos, crearCiclo, actualizarCiclo, borrarCiclo } = await import('@/api/ciclos')

describe('api/ciclos', () => {
  it('lista los ciclos del proyecto', async () => {
    get.mockResolvedValue({ data: [] })
    await listarCiclos(21)
    expect(get).toHaveBeenCalledWith('/proyectos/21/ciclos')
  })

  it('crea colgando del proyecto', async () => {
    post.mockResolvedValue({ data: { id: 1 } })
    await crearCiclo(21, { nombre: 'Compras', descripcion: null })

    const [url, body] = post.mock.calls[0]!
    expect(url).toBe('/proyectos/21/ciclos')
    expect(body).toEqual({ nombre: 'Compras', descripcion: null })
  })

  /** Editar y borrar NO llevan el proyecto en la ruta: es otra jerarquía. */
  it('edita y borra por id de ciclo, sin el proyecto en la ruta', async () => {
    put.mockResolvedValue({ data: {} })
    del.mockResolvedValue({ data: null })

    await actualizarCiclo(9, { nombre: 'Ventas' })
    await borrarCiclo(9)

    expect(put.mock.calls[0]![0]).toBe('/ciclos/9')
    expect(del).toHaveBeenCalledWith('/ciclos/9')
  })
})
