import { http } from '@/api/http'

/**
 * Contenido de la sub-fase 2.1 — Alcance y objetivos (Figura 23).
 *
 * Como en 1.1 y 1.2, el `GET` responde 200 con los campos en `null` y
 * `equipo: []` cuando la fase está vacía — nunca 404.
 *
 * **El `equipo` de acá NO es el RBAC del proyecto.** Es un roster descriptivo,
 * de texto libre, que va en el papel de trabajo: nombre, cargo y
 * responsabilidad. No otorga permisos ni tiene relación con `proyecto_miembro`;
 * la pantalla ofrece copiarlo desde ahí solo como punto de partida editable.
 */

export interface MiembroEquipoEncargo {
  nombre: string
  cargo: string | null
  responsabilidad: string | null
  /** Posición en la lista. Es `short` en el backend: nunca nulo. */
  orden: number
}

export interface AlcanceObjetivo {
  objetivoPrincipal: string | null
  objetivosEspecificos: string | null
  alcanceTrabajo: string | null
  /** V43 (2026-10-01, Dr. Mendoza): basado en riesgos, sustantivo, de cumplimiento... Texto libre. */
  enfoqueAuditoria: string | null
  equipo: MiembroEquipoEncargo[]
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

export function getAlcanceObjetivo(faseId: number) {
  return http.get<AlcanceObjetivo>(`/fases/${faseId}/alcance-objetivo`).then((r) => r.data)
}

/**
 * Guarda el formulario. El `equipo` es **reemplazo completo**: el backend borra
 * las filas anteriores y vuelve a insertar las recibidas, así que hay que
 * mandar siempre la lista entera, no solo lo que cambió.
 */
export function guardarAlcanceObjetivo(faseId: number, body: AlcanceObjetivo) {
  return http.put<AlcanceObjetivo>(`/fases/${faseId}/alcance-objetivo`, body).then((r) => r.data)
}
