import { http } from '@/api/http'

/**
 * Contenido de la sub-fase 1.1 — Entorno externo (Figura 21).
 *
 * `GET` nunca devuelve 404: si todavía no se llenó, responde 200 con los
 * campos en `null` y `competidores: []`.
 */

export interface Competidor {
  razonSocial: string
  orden: number | null
}

export interface EntornoExterno {
  sectorEconomico: string | null
  /** Entorno legal del negocio: leyes, entes reguladores y obligaciones del sector. */
  marcoRegulatorio: string | null
  /** Marco técnico del trabajo: normas contables (NIIF) y de auditoría (NIA) aplicables. */
  marcoNormativo: string | null
  factoresEconomicosActuales: string | null
  objetivosEstrategias: string | null
  /** V69 (NIA 250): cómo cumple la entidad sus leyes y regulaciones, y el riesgo de incumplirlas. */
  cumplimientoLeyes?: string | null
  competidores: Competidor[]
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

export function getEntornoExterno(faseId: number) {
  return http.get<EntornoExterno>(`/fases/${faseId}/entorno-externo`).then((r) => r.data)
}

/**
 * Guarda el formulario. La lista de competidores es **reemplazo completo**:
 * no hay CRUD por competidor, el backend borra e inserta de nuevo en la misma
 * transacción. Hay que mandar siempre la lista entera.
 */
export function guardarEntornoExterno(faseId: number, body: EntornoExterno) {
  return http.put<EntornoExterno>(`/fases/${faseId}/entorno-externo`, body).then((r) => r.data)
}
