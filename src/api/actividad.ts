import { http } from '@/api/http'
import type { Page, PageQuery } from '@/types/api'

/**
 * La bitácora del proyecto (backend V59, pedido del autor del 2026-10-09): lo que pasó en un proyecto —firmas,
 * preguntas de la 3.1, archivos, ciclos, equipo, IA aceptada, muestreo y hallazgos—, a la vista de todo el equipo y
 * del administrador (solo lectura). Es aparte de la bitácora del sistema (`api/auditoria`), que es del administrador.
 * Solo lectura: las entradas las escribe el backend en la misma transacción que la operación.
 */

export type GrupoActividad = 'FIRMAS' | 'PREGUNTAS' | 'ARCHIVOS' | 'CICLOS' | 'EQUIPO' | 'IA' | 'MUESTREO' | 'HALLAZGOS'

export interface EntradaActividad {
  id: number
  /** `FASE_PREPARADA`, `PREGUNTA_RECHAZADA`, … (ver `lib/actividad`). */
  tipo: string
  grupo: GrupoActividad
  faseId: number | null
  faseCodigo: string | null
  faseNombre: string | null
  /** Quién lo hizo; `null` si no hubo nadie autenticado o la cuenta ya no existe. */
  usuarioId: number | null
  usuarioNombre: string | null
  /** Datos copiados en el momento (el texto de la pregunta, el ciclo, el nombre del archivo); varía según el tipo. */
  detalle: Record<string, unknown>
  /** La armó la migración V59 con lo que el sistema ya guardaba: no se registró en el momento. */
  reconstruida: boolean
  creadoEn: string
}

export interface FiltrosActividad extends PageQuery {
  faseId?: number | null
  usuarioId?: number | null
  grupo?: GrupoActividad | null
  /** ISO-8601 con zona. */
  desde?: string | null
  hasta?: string | null
}

export function listarActividad(
  proyectoId: number,
  { page, size, faseId, usuarioId, grupo, desde, hasta }: FiltrosActividad = {},
) {
  return http
    .get<Page<EntradaActividad>>(`/proyectos/${proyectoId}/actividad`, {
      params: {
        ...(page != null ? { page } : {}),
        ...(size != null ? { size } : {}),
        // Los filtros ausentes no viajan, como en la bitácora del sistema.
        ...(faseId != null ? { faseId } : {}),
        ...(usuarioId != null ? { usuarioId } : {}),
        ...(grupo ? { grupo } : {}),
        ...(desde ? { desde } : {}),
        ...(hasta ? { hasta } : {}),
      },
    })
    .then((r) => r.data)
}
