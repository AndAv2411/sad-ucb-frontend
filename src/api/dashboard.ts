import { http } from '@/api/http'
import type { EstadoProyecto } from '@/types/domain'

/**
 * GET /dashboard — endpoint agregado: proyectos recientes + contadores por
 * estado + notificaciones no leidas (una sola llamada, ver HANDOFF.md §10).
 * Confirmar el shape exacto contra /v3/api-docs.
 */
export interface ProyectoListItem {
  id: number
  nombre: string
  razonSocial?: string
  estado: EstadoProyecto
}

export interface DashboardData {
  proyectosRecientes: ProyectoListItem[]
  contadoresPorEstado: Partial<Record<EstadoProyecto, number>>
  /** Es un CONTEO, no la lista. La lista va por GET /notificaciones (paginado). */
  notificacionesNoLeidas: number
}

export function getDashboard() {
  return http.get<DashboardData>('/dashboard').then((r) => r.data)
}
