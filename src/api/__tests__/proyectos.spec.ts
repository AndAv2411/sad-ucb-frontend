import { describe, expect, it, vi } from 'vitest'

/**
 * Cliente de la API de proyectos.
 *
 * Estos tests NO llaman al backend: mockean axios y verifican **cómo se arma
 * cada request** (ruta, query params, body). Sirven como documentación
 * ejecutable del contrato — si alguien cambia una ruta o un parámetro por
 * descuido, falla acá y no en producción.
 */
type Respuesta = Promise<{ data: unknown }>

const post = vi.fn<(url: string, body?: unknown, config?: unknown) => Respuesta>()
const get = vi.fn<(url: string, config?: unknown) => Respuesta>()
const del = vi.fn<(url: string) => Respuesta>()

vi.mock('@/api/http', () => ({
  http: {
    get: (...args: [string, unknown?]) => get(...args),
    post: (...args: [string, unknown?, unknown?]) => post(...args),
    delete: (...args: [string]) => del(...args),
  },
}))

const { crearProyecto, listarProyectos, quitarMiembro } = await import('@/api/proyectos')

describe('api/proyectos', () => {
  it('crearProyecto manda SIEMPRE miembros vacío', async () => {
    // El request acepta `miembros: [{usuarioId, rol}]` para alta directa, pero
    // el frontend no puede resolver un `usuarioId` (GET /usuarios es solo
    // SUPERADMIN). El equipo se arma con invitaciones, así que esta lista nunca
    // debe llevar nada.
    post.mockResolvedValue({ data: { id: 21 } })

    await crearProyecto({
      nombre: 'Auditoría 2026',
      razonSocial: 'Empresa S.A.',
      fechaInicio: '2026-01-01',
      fechaFin: '2026-06-30',
      horasPresupuestadas: 120,
      moneda: 'BOB',
      rolCreador: 'GERENTE',
    })

    const [url, body] = post.mock.calls[0]!
    expect(url).toBe('/proyectos')
    expect((body as { miembros: unknown[] }).miembros).toEqual([])
    expect(body).toMatchObject({ rolCreador: 'GERENTE', moneda: 'BOB' })
  })

  /**
   * El listado usa el `Pageable` de Spring (`?page=&size=`). Si no se mandan
   * los parámetros, el backend aplica sus propios valores por defecto y la
   * paginación de la tabla se desincroniza de lo que muestra.
   */
  it('listarProyectos usa la paginación de Spring con valores por defecto', async () => {
    get.mockResolvedValue({ data: { content: [], page: {} } })
    await listarProyectos()

    const config = get.mock.calls[0]![1] as { params: Record<string, unknown> }
    expect(config.params).toMatchObject({ page: 0, size: 10 })
  })

  /** Y cuando el usuario cambia de página, ese número tiene que llegar al servidor. */
  it('listarProyectos respeta la página pedida', async () => {
    get.mockResolvedValue({ data: { content: [], page: {} } })
    await listarProyectos({ page: 3, size: 25 })

    const config = get.mock.calls[0]![1] as { params: Record<string, unknown> }
    expect(config.params).toMatchObject({ page: 3, size: 25 })
  })

  /**
   * No hay un endpoint de "salir": salir es sacarse a uno mismo. La UI lo llama
   * con el propio `usuarioId`. El backend igual protege el caso extremo —
   * responde 409 si la salida dejaría el proyecto sin miembros, o sin ningún
   * revisor u operativo (nadie podría preparar o aprobar fases).
   */
  it('quitarMiembro es el mismo endpoint que usa "Salir del proyecto"', async () => {
    del.mockResolvedValue({ data: null })
    await quitarMiembro(21, 31)
    expect(del).toHaveBeenCalledWith('/proyectos/21/miembros/31')
  })
})
