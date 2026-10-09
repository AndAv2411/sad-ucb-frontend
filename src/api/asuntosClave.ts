import type { RespaldoNormativo } from '@/lib/ia'
import { http, TIMEOUT_IA_MS } from '@/api/http'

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
  /** La norma o el documento del diccionario que lo respalda (V56). */
  fuente: string | null
  /** Aceptado de una sugerencia de la IA (V56). Procedencia: no cambia al editar. */
  sugeridoPorIa: boolean
  /** Aceptado de una sugerencia sin una fuente de la base de conocimientos (V56). */
  sinRespaldoNormativo: boolean
  justificacionAceptacion: string | null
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
  /** Hasta 200 caracteres. */
  fuente: string | null
  /** Obligatoria (al menos 10 caracteres) en un asunto aceptado de la IA; en los demás se ignora. */
  justificacionAceptacion?: string | null
}

/** El alta: además, la procedencia de la IA, que solo se fija al crear (V56). */
export interface AsuntoClaveAlta extends AsuntoClaveCampos {
  sugeridoPorIa?: boolean
  sinRespaldoNormativo?: boolean
}

/** Una sugerencia de la IA (B7c): los campos del alta, más el porqué, que se muestra y no se guarda. */
export interface SugerenciaAsunto {
  titulo: string
  practicaEmpresa: string | null
  /** `null` si la IA nombró una norma que no estaba en lo que se le entregó: lo escribe el estudiante. */
  criterioNormativo: string | null
  respuestaAuditor: string | null
  fuente: string | null
  justificacion: string | null
}

export interface SugerenciasAsunto {
  sugerencias: SugerenciaAsunto[]
  /** Lo que la IA leyó del proyecto, en palabras: «Perfil de la entidad de 1.1 y 1.2», «3 riesgos de 4.3…». */
  fuentesConsultadas: string[]
  normasConsultadas: string[]
  respaldo: RespaldoNormativo
  modelo: string
}

/** Los de la 5.1, en el orden en que se escribieron. 400 en otra sub-fase. */
export function listarAsuntosClave(faseId: number) {
  return http.get<AsuntoClave[]>(`/fases/${faseId}/asuntos-clave`).then((r) => r.data)
}

export function crearAsuntoClave(faseId: number, body: AsuntoClaveAlta) {
  return http.post<AsuntoClave>(`/fases/${faseId}/asuntos-clave`, body).then((r) => r.data)
}

export function actualizarAsuntoClave(id: number, body: AsuntoClaveCampos & { version: string }) {
  return http.put<AsuntoClave>(`/asuntos-clave/${id}`, body).then((r) => r.data)
}

export function borrarAsuntoClave(id: number) {
  return http.delete(`/asuntos-clave/${id}`).then(() => undefined)
}

/**
 * Punto 3 del candado (B7c). No guarda nada; ~1 minuto con el modelo local, de ahí el tope largo. 409 «Sin datos del
 * proyecto» si 1.1, 1.2 y 4.3 están vacías.
 */
export function sugerirAsuntosClave(faseId: number) {
  return http
    .post<SugerenciasAsunto>(`/fases/${faseId}/asuntos-clave/sugerencias-ia`, undefined, { timeout: TIMEOUT_IA_MS })
    .then((r) => r.data)
}
