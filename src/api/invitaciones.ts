import { http } from '@/api/http'
import type { EstadoInvitacion, RolProyecto } from '@/types/domain'

/**
 * Módulo de invitaciones (GUIA_FRONTEND.md §3.2) — la forma recomendada de
 * sumar gente a un proyecto.
 *
 * Existe porque `GET /usuarios` (única manera de resolver un email a un
 * `usuarioId`) es exclusivo de ADMINISTRADOR: un miembro normal no tiene cómo
 * buscar a un colega. Acá el backend resuelve el email por dentro, sin exponer
 * el listado de usuarios.
 */

export interface Invitacion {
  id: number
  proyectoId: number
  proyectoNombre: string
  invitadoPorNombre: string
  usuarioInvitadoId: number
  usuarioInvitadoNombre: string
  usuarioInvitadoEmail: string
  rolPropuesto: RolProyecto
  estado: EstadoInvitacion
  creadoEn: string
  respondidoEn: string | null
}

export interface InvitacionCreate {
  email: string
  rol: RolProyecto
}

/**
 * Invita por email. 404 si no existe cuenta con ese correo (el registro es
 * abierto pero no se invita a quien no tiene cuenta), 409 si ya es miembro o
 * si ya hay una invitación PENDIENTE para ese usuario en este proyecto.
 */
export function invitarAProyecto(proyectoId: number, body: InvitacionCreate) {
  return http.post<Invitacion>(`/proyectos/${proyectoId}/invitaciones`, body).then((r) => r.data)
}

/** Todas las invitaciones del proyecto, en cualquier estado. */
export function listarInvitacionesProyecto(proyectoId: number) {
  return http.get<Invitacion[]>(`/proyectos/${proyectoId}/invitaciones`).then((r) => r.data)
}

/** Mis invitaciones PENDIENTE (autoscoped al token). */
export function listarMisInvitaciones() {
  return http.get<Invitacion[]>('/invitaciones').then((r) => r.data)
}

/** Crea la membresía con el `rolPropuesto` — el rol no se puede cambiar acá. */
export function aceptarInvitacion(id: number) {
  return http.post<Invitacion>(`/invitaciones/${id}/aceptar`).then((r) => r.data)
}

export function rechazarInvitacion(id: number) {
  return http.post<Invitacion>(`/invitaciones/${id}/rechazar`).then((r) => r.data)
}

/**
 * Cancela una invitación que todavía nadie respondió, desde el lado de quien
 * invitó.
 *
 * Lo puede hacer **cualquier miembro del proyecto**, no solo quien la mandó — el
 * mismo permiso que para crearla. La persona invitada, en cambio, no: para ella
 * el camino es `rechazarInvitacion`.
 *
 * 409 si ya fue respondida (`"La invitación N ya fue respondida (estado: ACEPTADA)"`).
 *
 * ⚠️ **Es un borrado, no un estado.** La invitación desaparece del listado; no
 * queda como "CANCELADA" en el historial. Por eso la confirmación lo dice: se
 * pierde el registro de que esa persona fue invitada alguna vez.
 */
export function cancelarInvitacion(id: number) {
  return http.delete(`/invitaciones/${id}`).then(() => undefined)
}
