import { http } from '@/api/http'
import type { Moneda, TipoEntregable } from '@/types/domain'

/**
 * Contenido de la sub-fase 2.2 — Tiempo y recursos (Figura 24).
 *
 * Como el resto de la fase 1 y 2, el `GET` responde 200 con todo en `null` y
 * las listas vacías cuando la fase no se llenó — nunca 404.
 *
 * Dos listas hijas, ambas de **reemplazo completo**:
 *
 * - `sucursales`: texto libre con orden, igual que los competidores de 1.1.
 * - `entregables`: valores del enum `TipoEntregable`, **sin repetir**. El
 *   backend responde 400 (`EntregableDuplicadoException`) si llega el mismo dos
 *   veces; la UI los modela como casillas, así que el duplicado no se puede
 *   construir.
 */

export interface Sucursal {
  nombreSucursal: string
  /** Posición en la lista. Es `short` en el backend: nunca nulo. */
  orden: number
}

export interface TiempoRecurso {
  presupuesto: number | null
  moneda: Moneda | null
  /** Los cinco son `LocalDate`: "YYYY-MM-DD", sin hora ni zona. */
  fechaInicio: string | null
  fechaFin: string | null
  fechaTrabajoCampoInicio: string | null
  fechaTrabajoCampoFin: string | null
  fechaReunionCierreGerencia: string | null
  sucursales: Sucursal[]
  entregables: TipoEntregable[]
  /**
   * Marca de versión para el bloqueo optimista. Es un **timestamp ISO**, no un
   * contador — el backend usa `@Version` sobre `actualizadoEn`.
   *
   * Se trata como opaca: se guarda la que vino en el `GET` y se devuelve tal
   * cual en el `PUT`. Si no coincide con la de la base, el backend responde
   * **409 "Conflicto de edición"** sin escribir nada. `null` significa "sin
   * comprobar": es lo que se manda la primera vez, cuando la fase todavía no
   * tiene contenido guardado.
   */
  version: string | null
}

export function getTiempoRecurso(faseId: number) {
  return http.get<TiempoRecurso>(`/fases/${faseId}/tiempo-recurso`).then((r) => r.data)
}

export function guardarTiempoRecurso(faseId: number, body: TiempoRecurso) {
  return http.put<TiempoRecurso>(`/fases/${faseId}/tiempo-recurso`, body).then((r) => r.data)
}
