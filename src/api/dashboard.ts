import { http } from '@/api/http'
import type { ProyectoListItem } from '@/api/proyectos'
import type { EstadoProyecto } from '@/types/domain'

/**
 * GET /dashboard — endpoint agregado: proyectos recientes + contadores por
 * estado + notificaciones no leidas (una sola llamada, ver HANDOFF.md §10).
 *
 * Los proyectos recientes son el mismo `ProyectoListItem` del listado, con el
 * progreso y los avisos del equipo (comprobado contra el backend el
 * 2026-10-02); antes acá se declaraba una versión recortada.
 */
export interface DashboardData {
  proyectosRecientes: ProyectoListItem[]
  contadoresPorEstado: Partial<Record<EstadoProyecto, number>>
  /** Es un CONTEO, no la lista. La lista va por GET /notificaciones (paginado). */
  notificacionesNoLeidas: number
}

export function getDashboard() {
  return http.get<DashboardData>('/dashboard').then((r) => r.data)
}
