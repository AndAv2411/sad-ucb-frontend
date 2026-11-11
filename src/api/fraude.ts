import { http } from '@/api/http'

/**
 * Factores de riesgo de fraude de la NIA 240 en la sub-fase 4.3 (backend V72, 2026-11-11, aprobados por el
 * Dr. Mendoza). El catálogo de 19 factores lo define el backend (`FactorFraude`) y llega completo en cada `GET`,
 * en su orden, con lo respondido. Solo en la 4.3: en otra sub-fase, 400.
 */

export type RespuestaFactor = 'SI' | 'NO' | 'NO_APLICA'
export type GrupoFactorFraude = 'INCENTIVOS' | 'OPORTUNIDADES' | 'ACTITUDES'

export interface FactorFraude {
  /** Código estable del catálogo (I1…I6, O1…O7, A1…A6). */
  codigo: string
  grupo: GrupoFactorFraude
  grupoNombre: string
  texto: string
  respuesta: RespuestaFactor | null
  observacion: string | null
}

export interface EvaluacionFraude {
  factores: FactorFraude[]
  conclusion: string | null
  /** `null`: nunca se guardó. Se manda de vuelta al guardar (409 «Conflicto de edición» si cambió). */
  version: string | null
}

export interface EvaluacionFraudeGuardar {
  /** Un factor sin respuesta ni observación se descarta. Un código desconocido o repetido da 400. */
  respuestas: { codigo: string; respuesta: RespuestaFactor | null; observacion: string | null }[]
  conclusion: string | null
  version: string | null
}

export function getEvaluacionFraude(faseId: number) {
  return http.get<EvaluacionFraude>(`/fases/${faseId}/fraude`).then((r) => r.data)
}

export function guardarEvaluacionFraude(faseId: number, body: EvaluacionFraudeGuardar) {
  return http.put<EvaluacionFraude>(`/fases/${faseId}/fraude`, body).then((r) => r.data)
}
