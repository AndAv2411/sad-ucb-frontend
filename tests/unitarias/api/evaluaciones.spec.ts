import { describe, expect, it, vi } from 'vitest'

/**
 * Cliente de evaluaciones. No hay `PUT` ni `DELETE` a propósito: el backend
 * hace **upsert** por `(proyecto, usuario)`, así que corregir una nota es
 * volver a postearla.
 */
type Respuesta = Promise<{ data: unknown }>

const get = vi.fn<(url: string) => Respuesta>()
const post = vi.fn<(url: string, body?: unknown) => Respuesta>()

vi.mock('@/api/http', () => ({
  http: { get: (...a: [string]) => get(...a), post: (...a: [string, unknown?]) => post(...a) },
}))

const modulo = await import('@/api/evaluaciones')
const { listarEvaluaciones, guardarEvaluacion } = modulo

describe('api/evaluaciones', () => {
  it('lista por proyecto', async () => {
    get.mockResolvedValue({ data: [] })
    await listarEvaluaciones(75)
    expect(get).toHaveBeenCalledWith('/proyectos/75/evaluaciones')
  })

  it('guarda con POST, mandando a quién y los puntajes de la rúbrica (V73)', async () => {
    post.mockResolvedValue({ data: {} })
    const puntajes = { conocimiento: 25, papeles: 20, equipo: 22.5, plazos: 15 }
    await guardarEvaluacion(75, { usuarioId: 68, puntajes, comentario: 'Buen trabajo' })
    expect(post).toHaveBeenCalledWith('/proyectos/75/evaluaciones', {
      usuarioId: 68,
      puntajes,
      comentario: 'Buen trabajo',
    })
  })

  /**
   * Si algún día apareciera un `actualizarEvaluacion`, sería un `PUT` que el
   * backend no tiene. El upsert es la única vía.
   */
  it('no expone actualizar ni borrar', () => {
    expect(Object.keys(modulo).sort()).toEqual(['guardarEvaluacion', 'listarEvaluaciones'])
  })
})
