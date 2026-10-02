import { http } from '@/api/http'
import type { Page, PageQuery } from '@/types/api'

/** GET /notificaciones (paginado) · PATCH /notificaciones/{id}/leer */
export interface Notificacion {
  id: number
  mensaje: string
  leido: boolean
  proyectoId: number | null
  faseId: number | null
  creadoEn: string
  /**
   * Quién hizo la acción que se avisa (V44, 2026-10-02). `null` en las notificaciones anteriores a esa fecha y en
   * las del propio sistema.
   */
  actorId: number | null
  actorNombre: string | null
}

export function listarNotificaciones(query: PageQuery = {}) {
  return http
    .get<Page<Notificacion>>('/notificaciones', {
      params: { page: query.page ?? 0, size: query.size ?? 20, sort: query.sort },
    })
    .then((r) => r.data)
}

export function marcarLeida(id: number) {
  return http.patch(`/notificaciones/${id}/leer`).then(() => undefined)
}
