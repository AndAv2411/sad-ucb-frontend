import { describe, expect, it } from 'vitest'
import { destinoNotificacion, inicialesDe, invitacionDeNotificacion } from '@/lib/notificaciones'
import type { Notificacion } from '@/api/notificaciones'
import type { Invitacion } from '@/api/invitaciones'

function notificacion(p: Partial<Notificacion> = {}): Notificacion {
  return {
    id: 1,
    mensaje: 'Administrador SAD-UCB te invitó a unirte a "Esqueleto" como JUNIOR',
    leido: false,
    proyectoId: 120,
    faseId: null,
    creadoEn: '2026-09-16T21:07:00.050-04:00',
    actorId: null,
    actorNombre: null,
    ...p,
  }
}

function invitacion(p: Partial<Invitacion> = {}): Invitacion {
  return {
    id: 9,
    proyectoId: 120,
    proyectoNombre: 'Esqueleto',
    invitadoPorNombre: 'Administrador SAD-UCB',
    usuarioInvitadoId: 5,
    usuarioInvitadoNombre: 'Nadia',
    usuarioInvitadoEmail: 'nadia@ucb.edu.bo',
    rolPropuesto: 'JUNIOR',
    estado: 'PENDIENTE',
    creadoEn: '2026-09-16T21:07:00.040-04:00',
    respondidoEn: null,
    ...p,
  }
}

describe('invitacionDeNotificacion', () => {
  it('empareja el aviso con la invitación pendiente del mismo proyecto', () => {
    const inv = invitacion()
    expect(invitacionDeNotificacion(notificacion(), [inv])).toBe(inv)
  })

  it('un aviso de fase nunca es una invitación', () => {
    expect(invitacionDeNotificacion(notificacion({ faseId: 3 }), [invitacion()])).toBeNull()
  })

  it('sin invitación pendiente de ese proyecto no hay nada que responder', () => {
    expect(invitacionDeNotificacion(notificacion(), [invitacion({ proyectoId: 7 })])).toBeNull()
    expect(invitacionDeNotificacion(notificacion(), [])).toBeNull()
    expect(invitacionDeNotificacion(notificacion(), undefined)).toBeNull()
  })

  /**
   * El caso de la captura del bug: dos avisos del mismo proyecto, el de SENIOR
   * (9:05, invitación ya respondida) y el de JUNIOR (9:07, la pendiente). El
   * viejo no debe abrir la invitación nueva.
   */
  it('un aviso anterior a la invitación pendiente es de otra invitación', () => {
    const viejo = notificacion({ creadoEn: '2026-09-16T21:05:00.000-04:00' })
    expect(invitacionDeNotificacion(viejo, [invitacion()])).toBeNull()
  })

  it('tolera unos milisegundos de diferencia entre las dos fechas', () => {
    const casiIgual = notificacion({ creadoEn: '2026-09-16T21:07:00.030-04:00' })
    expect(invitacionDeNotificacion(casiIgual, [invitacion()])).not.toBeNull()
  })
})

describe('destinoNotificacion', () => {
  it('lleva a la fase, al proyecto o a ningún lado', () => {
    expect(destinoNotificacion(notificacion({ faseId: 3 }))).toEqual({
      name: 'fase',
      params: { id: 120, faseId: 3 },
    })
    expect(destinoNotificacion(notificacion())).toEqual({
      name: 'proyecto-detalle',
      params: { id: 120 },
    })
    expect(destinoNotificacion(notificacion({ proyectoId: null }))).toBeNull()
  })
})

/** El círculo de quien hizo la acción en una notificación (V44, 2026-10-02). */
describe('inicialesDe', () => {
  it('toma las dos primeras palabras', () => {
    expect(inicialesDe('Carlos Andrés Mamani Villarroel')).toBe('CA')
    expect(inicialesDe('  ana   pérez ')).toBe('AP')
  })

  it('con una sola palabra, una inicial', () => {
    expect(inicialesDe('Administrador')).toBe('A')
  })
})

