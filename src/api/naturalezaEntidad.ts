import { http } from '@/api/http'

/**
 * Contenido de la sub-fase 1.2 — Naturaleza de la entidad (Figura 22).
 *
 * Mismo patrón que el entorno externo (1.1): `GET` **nunca devuelve 404**. Si
 * la fase todavía no se llenó responde 200 con los tres campos en `null`
 * (`NaturalezaEntidadResponse.vacio()` del backend), así que la pantalla no
 * tiene que distinguir "no existe" de "existe vacío" — se trata como formulario
 * en blanco.
 *
 * A diferencia de 1.1, acá no hay listas hijas: son tres campos de texto libre,
 * los tres opcionales del lado del backend.
 */

export interface NaturalezaEntidad {
  actividadPrincipal: string | null
  estructuraPropiedad: string | null
  principalesClientes: string | null
  /** V69 (NIA 315): los sistemas de información de la entidad y su complejidad. */
  entornoTi?: string | null
  /** V69 (NIA 550): las partes relacionadas y sus transacciones con la entidad. */
  partesRelacionadas?: string | null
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

export function getNaturalezaEntidad(faseId: number) {
  return http.get<NaturalezaEntidad>(`/fases/${faseId}/naturaleza-entidad`).then((r) => r.data)
}

export function guardarNaturalezaEntidad(faseId: number, body: NaturalezaEntidad) {
  return http
    .put<NaturalezaEntidad>(`/fases/${faseId}/naturaleza-entidad`, body)
    .then((r) => r.data)
}
