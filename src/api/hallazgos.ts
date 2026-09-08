import { http } from '@/api/http'

/**
 * Hallazgos de auditoría — CRUD **del proyecto**, no de una sub-fase.
 *
 * Es la estructura clásica de un hallazgo (condición, criterio, causa, efecto,
 * recomendación). Los cinco campos son texto libre y **todos opcionales en el
 * backend**: un `POST {}` responde 201 con los cinco en `null` (verificado el
 * 2026-09-08). Eso permitiría llenar la tabla de filas vacías, así que la
 * validación de "al menos uno" la pone el frontend — ver `schemas/hallazgo`.
 *
 * Permisos verificados: cualquier **miembro** del proyecto crea, edita y borra
 * **cualquier** hallazgo, no solo los propios. `creadoPor` es informativo, no
 * un dueño. Un no-miembro recibe 403.
 */

export interface HallazgoCampos {
  condicion: string | null
  criterio: string | null
  causa: string | null
  efecto: string | null
  recomendacion: string | null
}

export interface Hallazgo extends HallazgoCampos {
  id: number
  proyectoId: number
  /** Solo el id — cruzar contra `GET /proyectos/{id}/miembros` para el nombre. */
  creadoPor: number
  creadoEn: string
}

export function listarHallazgos(proyectoId: number) {
  return http.get<Hallazgo[]>(`/proyectos/${proyectoId}/hallazgos`).then((r) => r.data)
}

export function crearHallazgo(proyectoId: number, body: HallazgoCampos) {
  return http.post<Hallazgo>(`/proyectos/${proyectoId}/hallazgos`, body).then((r) => r.data)
}

/** Ojo con la ruta: la edición **no** cuelga del proyecto, va por el id suelto. */
export function actualizarHallazgo(id: number, body: HallazgoCampos) {
  return http.put<Hallazgo>(`/hallazgos/${id}`, body).then((r) => r.data)
}

export function borrarHallazgo(id: number) {
  return http.delete(`/hallazgos/${id}`).then(() => undefined)
}
