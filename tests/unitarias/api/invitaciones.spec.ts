import { describe, expect, it, vi } from 'vitest'

/**
 * Cliente del módulo de invitaciones.
 *
 * El flujo tiene dos protagonistas: quien invita (desde el proyecto) y quien
 * recibe (desde su propio panel). Cada uno tiene su endpoint, y mezclarlos
 * significaría mostrarle a alguien invitaciones que no le corresponden.
 */
type Respuesta = Promise<{ data: unknown }>

const post = vi.fn<(url: string, body?: unknown) => Respuesta>()
const get = vi.fn<(url: string) => Respuesta>()
const del = vi.fn<(url: string) => Respuesta>()

vi.mock('@/api/http', () => ({
  http: {
    get: (...args: [string]) => get(...args),
    post: (...args: [string, unknown?]) => post(...args),
    delete: (...args: [string]) => del(...args),
  },
}))

const {
  invitarAProyecto,
  listarInvitacionesProyecto,
  listarMisInvitaciones,
  aceptarInvitacion,
  rechazarInvitacion,
  cancelarInvitacion,
} = await import('@/api/invitaciones')

describe('api/invitaciones', () => {
  /**
   * Se invita por CORREO, no por id: el backend resuelve la cuenta por dentro.
   * Devuelve 404 si nadie tiene ese correo registrado y 409 si la persona ya es
   * miembro o ya tiene una invitación pendiente al mismo proyecto.
   */
  it('invitar manda email y rol propuesto al endpoint del proyecto', async () => {
    post.mockResolvedValue({ data: {} })
    await invitarAProyecto(21, { email: 'colega@ucb.edu.bo', rol: 'SENIOR' })
    expect(post).toHaveBeenCalledWith('/proyectos/21/invitaciones', {
      email: 'colega@ucb.edu.bo',
      rol: 'SENIOR',
    })
  })

  it('las invitaciones del proyecto y las propias son endpoints distintos', async () => {
    // Una lista todas las del proyecto (cualquier estado); la otra es
    // autoscoped al token y solo trae las PENDIENTE propias.
    get.mockResolvedValue({ data: [] })
    await listarInvitacionesProyecto(21)
    expect(get).toHaveBeenCalledWith('/proyectos/21/invitaciones')

    get.mockResolvedValue({ data: [] })
    await listarMisInvitaciones()
    expect(get).toHaveBeenCalledWith('/invitaciones')
  })

  /**
   * La respuesta no lleva cuerpo porque no hay nada que negociar: el rol quedó
   * fijado al invitar y no se puede ajustar al aceptar. Quién responde sale del
   * token — nadie puede aceptar una invitación ajena.
   */
  it('aceptar y rechazar van sin body', async () => {
    post.mockResolvedValue({ data: {} })
    await aceptarInvitacion(2)
    expect(post).toHaveBeenCalledWith('/invitaciones/2/aceptar')

    post.mockResolvedValue({ data: {} })
    await rechazarInvitacion(2)
    expect(post).toHaveBeenCalledWith('/invitaciones/2/rechazar')
  })

  /**
   * Cancelar es del lado de **quien invitó** y va por el id suelto, sin el
   * proyecto en la ruta — igual que aceptar y rechazar, pero con DELETE. Es un
   * borrado: la invitación no queda como "CANCELADA", desaparece.
   */
  it('cancelarInvitacion hace DELETE por el id de la invitación', async () => {
    del.mockResolvedValue({ data: undefined })
    await cancelarInvitacion(44)
    expect(del).toHaveBeenCalledWith('/invitaciones/44')
  })

  /** No hay que confundirlo con rechazar, que es del lado del invitado. */
  it('cancelar y rechazar son endpoints distintos', async () => {
    del.mockResolvedValue({ data: undefined })
    post.mockResolvedValue({ data: {} })
    await cancelarInvitacion(7)
    await rechazarInvitacion(7)
    expect(del).toHaveBeenCalledWith('/invitaciones/7')
    expect(post).toHaveBeenCalledWith('/invitaciones/7/rechazar')
  })
})
