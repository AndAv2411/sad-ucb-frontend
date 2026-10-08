import { http } from '@/api/http'

/**
 * Asuntos clave de auditoría de la sub-fase 5.1 (B7 del Dr. Mendoza, backend V53): varios por proyecto, cada uno con
 * un título y tres campos. Un CRUD como el programa de la 5.3: listar y crear cuelgan de la fase; editar y borrar, del
 * asunto. Escribir pasa la 5.1 a «En proceso»; con la sub-fase revisada o aprobada, 409.
 */
export interface AsuntoClave {
  id: number
  faseId: number
  titulo: string
  /** Lo que hace la empresa. `null` mientras no se escriba, igual que los otros dos. */
  practicaEmpresa: string | null
  /** Lo que dice la norma. */
  criterioNormativo: string | null
  /** Lo que hace el auditor. */
  respuestaAuditor: string | null
  creadoEn: string
  /** Va en el próximo `PUT`; si no coincide, 409 «Conflicto de edición». */
  version: string
}

export interface AsuntoClaveCampos {
  /** Obligatorio, hasta 200 caracteres. */
  titulo: string
  practicaEmpresa: string | null
  criterioNormativo: string | null
  respuestaAuditor: string | null
}

/** Los de la 5.1, en el orden en que se escribieron. 400 en otra sub-fase. */
export function listarAsuntosClave(faseId: number) {
  return http.get<AsuntoClave[]>(`/fases/${faseId}/asuntos-clave`).then((r) => r.data)
}

export function crearAsuntoClave(faseId: number, body: AsuntoClaveCampos) {
  return http.post<AsuntoClave>(`/fases/${faseId}/asuntos-clave`, body).then((r) => r.data)
}

export function actualizarAsuntoClave(id: number, body: AsuntoClaveCampos & { version: string }) {
  return http.put<AsuntoClave>(`/asuntos-clave/${id}`, body).then((r) => r.data)
}

export function borrarAsuntoClave(id: number) {
  return http.delete(`/asuntos-clave/${id}`).then(() => undefined)
}
