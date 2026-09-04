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
  marcoRegulatorioEspecifico: string | null
  factoresEconomicosActuales: string | null
  competidores: Competidor[]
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
