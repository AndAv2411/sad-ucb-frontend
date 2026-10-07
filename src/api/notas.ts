import { http } from '@/api/http'

/**
 * Notas y tareas por sub-fase (B5 del Dr. Mendoza, backend V49): de un miembro para otro, o para uno mismo, con fecha
 * límite opcional. **Solo las ven quien la escribe y quien la recibe**: el backend nunca devuelve las de otros, y a
 * cualquier otro le responde 404 por una nota ajena. No son contenido: se pueden escribir y marcar también con la
 * sub-fase revisada o aprobada.
 */

/** Una vuelta de una tarea (V51): la devolvieron (estaba lista, vuelve a «Pendiente») o la reasignaron. */
export interface NotaEvento {
  tipo: 'DEVUELTA' | 'REASIGNADA'
  /** Obligatorio al devolver; opcional al reasignar. */
  motivo: string | null
  /** Quién la tenía y quién la tiene después (el mismo, si solo se devolvió). */
  deNombre: string
  aNombre: string
  actorNombre: string
  creadoEn: string
}

export interface Nota {
  id: number
  faseId: number
  autorId: number
  autorNombre: string
  destinatarioId: number
  destinatarioNombre: string
  texto: string
  /** `LocalDate` («YYYY-MM-DD»): nunca por `new Date(texto)` (ver `lib/fecha`). */
  fechaLimite: string | null
  lista: boolean
  listaEn: string | null
  creadaEn: string
  /** Va en el próximo `PUT`; si no coincide, 409 «Conflicto de edición». */
  version: string
  /** Respecto de quien pide: la escribió (la edita o la borra) / la recibe (la marca como lista). */
  escritaPorMi: boolean
  paraMi: boolean
  /** Solo en «Mis tareas» (`misTareas`); en la lista de una sub-fase vienen en `null`. */
  proyectoId: number | null
  proyectoNombre: string | null
  faseCodigo: string | null
  faseNombre: string | null
  /** Las veces que se devolvió o se reasignó, de la más vieja a la más nueva (V51). */
  historial: NotaEvento[]
}

export interface NotaNueva {
  destinatarioId: number
  texto: string
  fechaLimite: string | null
}

/** Las de la sub-fase que escribí o recibí, de la más nueva a la más vieja. */
export function listarNotas(faseId: number) {
  return http.get<Nota[]>(`/fases/${faseId}/notas`).then((r) => r.data)
}

/** 400 si el destinatario no es del proyecto o la fecha está fuera de rango. Avisa a quien la recibe. */
export function crearNota(faseId: number, body: NotaNueva) {
  return http.post<Nota>(`/fases/${faseId}/notas`, body).then((r) => r.data)
}

/** Solo quien la escribió (403 si no); el destinatario no cambia. */
export function editarNota(id: number, body: { texto: string; fechaLimite: string | null; version: string }) {
  return http.put<Nota>(`/notas/${id}`, body).then((r) => r.data)
}

export function borrarNota(id: number) {
  return http.delete(`/notas/${id}`).then(() => undefined)
}

/** Solo quien la recibió. Marcarla avisa a quien la escribió, si es otra persona. */
export function marcarNotaLista(id: number, lista: boolean) {
  return (lista ? http.post<Nota>(`/notas/${id}/lista`) : http.delete<Nota>(`/notas/${id}/lista`)).then((r) => r.data)
}

/**
 * Quien la escribió **devuelve** una tarea marcada como lista: vuelve a «Pendiente», con motivo obligatorio. Con
 * `destinatarioId` distinto, además la pasa a esa persona. 400 si no estaba lista o es una nota personal.
 */
export function devolverNota(id: number, body: { motivo: string; destinatarioId?: number | null; version: string }) {
  return http.post<Nota>(`/notas/${id}/devolver`, body).then((r) => r.data)
}

/** Quien la escribió la **reasigna** a otro miembro; motivo opcional. La persona anterior deja de verla. */
export function reasignarNota(id: number, body: { destinatarioId: number; motivo?: string | null; version: string }) {
  return http.post<Nota>(`/notas/${id}/reasignar`, body).then((r) => r.data)
}

/** «Mis tareas»: las abiertas que recibí, en todos mis proyectos, primero las que vencen antes. */
export function misTareas() {
  return http.get<Nota[]>('/notas/mias').then((r) => r.data)
}
