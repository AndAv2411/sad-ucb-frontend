import { http } from '@/api/http'
import type { ManejoRiesgo } from '@/types/domain'

/**
 * Matriz de riesgos de la sub-fase 4.3 (Figura 29) y su mapa de calor.
 *
 * A diferencia del resto de la fase 4, acá no hay un único formulario: es un
 * CRUD de filas. Por eso el recurso cuelga de la fase para listar y crear, y
 * del propio riesgo para editar y borrar.
 */

export interface Riesgo {
  id: number
  faseId: number
  descripcion: string
  categoria: string | null
  manejoRiesgo: ManejoRiesgo | null
  impacto: number | null
  probabilidad: number | null
  /**
   * `impacto × probabilidad`, **calculada por el backend** (columna generada en
   * la base). Se muestra, nunca se envía.
   */
  puntuacion: number | null
  estrategiaControl: string | null
  comentarios: string | null
  /** Hoy siempre `false`: los endpoints de IA no existen todavía. */
  sugeridoPorIa: boolean
  referenciaNia: string | null
  creadoEn: string
  /** Para el bloqueo optimista al editar (ver `RiesgoCreate.version`). */
  version: string
}

/** Lo que acepta el `POST`/`PUT`. Sin `puntuacion`: la deriva el backend. */
export interface RiesgoCreate {
  descripcion: string
  categoria: string | null
  manejoRiesgo: ManejoRiesgo | null
  impacto: number | null
  probabilidad: number | null
  estrategiaControl: string | null
  comentarios: string | null
  referenciaNia: string | null
  /**
   * Solo al editar (desde el 2026-09-16): la versión de la fila tal como estaba
   * al abrir el diálogo. Si alguien la editó mientras tanto → 409 "Conflicto de
   * edición" y no se escribe nada. Al crear se ignora.
   */
  version?: string | null
}

/**
 * Una celda de la grilla 5×5 con riesgos. **El backend solo devuelve las celdas
 * ocupadas**, así que hay que completar el resto antes de dibujar — lo hace
 * `construirGrilla` en `lib/riesgo.ts`. Tampoco clasifica en bandas: eso es
 * decisión del frontend.
 */
export interface CeldaMapaCalor {
  impacto: number
  probabilidad: number
  puntuacion: number
  cantidadRiesgos: number
}

export function listarRiesgos(faseId: number) {
  return http.get<Riesgo[]>(`/fases/${faseId}/riesgos`).then((r) => r.data)
}

export function crearRiesgo(faseId: number, body: RiesgoCreate) {
  return http.post<Riesgo>(`/fases/${faseId}/riesgos`, body).then((r) => r.data)
}

export function getMapaCalor(faseId: number) {
  return http.get<CeldaMapaCalor[]>(`/fases/${faseId}/riesgos/mapa-calor`).then((r) => r.data)
}

/** Editar y borrar cuelgan del riesgo, no de la fase. */
export function actualizarRiesgo(riesgoId: number, body: RiesgoCreate) {
  return http.put<Riesgo>(`/riesgos/${riesgoId}`, body).then((r) => r.data)
}

export function borrarRiesgo(riesgoId: number) {
  return http.delete(`/riesgos/${riesgoId}`).then(() => undefined)
}
