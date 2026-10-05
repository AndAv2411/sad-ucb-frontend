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

/**
 * GET /dashboard/gerencial — el panel del administrador (B3, 2026-10-05): sobre todos los proyectos, o los de un
 * período (`AAAA-N` o `SIN_PERIODO`). Solo ADMINISTRADOR (403 para los demás). Los conteos van por clave de estado;
 * una clave que falta vale cero. Las sub-fases vienen siempre las 12, en el orden del catálogo.
 */
export interface DashboardGerencial {
  periodo: string | null
  totalProyectos: number
  periodosDisponibles: string[]
  proyectosPorPeriodo: { periodo: string | null; porEstado: Partial<Record<EstadoProyecto, number>> }[]
  subFases: {
    codigo: string
    nombre: string
    /** `APROBADO`, `REVISADO`… y `POR_INICIAR` para las que no tienen estado. */
    porEstado: Record<string, number>
    /** Cada paso a «Observado» del historial cuenta. */
    observaciones: number
    proyectosObservados: number
  }[]
  /**
   * El desempeño por la nota (0 a 100), solo agregados (2026-10-05): aprobación en 60. `REPROBADO` < 60, `REGULAR`
   * 60–70, `BUENO` > 70 hasta 85, `EXCELENTE` > 85. Cada evaluación es un estudiante en un proyecto.
   */
  desempeno: {
    evaluaciones: number
    promedio: number | null
    porTramo: Record<'REPROBADO' | 'REGULAR' | 'BUENO' | 'EXCELENTE', number>
  }
}

export function getDashboardGerencial(periodo: string | null) {
  return http
    .get<DashboardGerencial>('/dashboard/gerencial', { params: periodo ? { periodo } : {} })
    .then((r) => r.data)
}
