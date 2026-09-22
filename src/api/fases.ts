import { http } from '@/api/http'
import type { EstadoFase } from '@/types/domain'

/**
 * Sub-fases y su máquina de estados (GUIA_FRONTEND.md §1).
 *
 * `NULL`/`OBSERVADO` → `PREPARADO` → `APROBADO`. `APROBADO` es **terminal**:
 * no hay endpoint para desaprobar, y con la fase aprobada todos los endpoints
 * de contenido (PUT del formulario, subir/borrar evidencia) responden 409.
 * De `PREPARADO` se sale aprobando u observando (revisores) o **retirándola de
 * revisión** (operativos, desde el 2026-09-22), que la devuelve al estado que
 * tenía antes de prepararla.
 */

/** Fila del índice de fases del proyecto. */
export interface FaseResumen {
  id: number
  codigo: string
  nombre: string
  fasePadre: number
  orden: number
  estado: EstadoFase
}

/** `GET /proyectos/{id}/fases` — siempre 5 grupos, en orden fijo. */
export interface FaseIndice {
  fasePadre: number
  nombreFasePadre: string
  /**
   * % de sub-fases con `estado != null`. Mide **contenido cargado**, no
   * aprobación: un grupo puede estar al 100% y seguir "En revisión".
   */
  progresoPorcentaje: number
  fases: FaseResumen[]
}

/** `GET /fases/{id}` — el estado que pinta el encabezado Preparado/Revisado. */
export interface Fase {
  id: number
  proyectoId: number
  fasePadre: number
  codigo: string
  nombre: string
  orden: number
  estado: EstadoFase
  preparadoPor: number | null
  preparadoEn: string | null
  revisadoPor: number | null
  revisadoEn: string | null
  comentarioObservacion: string | null
}

export interface FaseHistorial {
  id: number
  estadoAnterior: EstadoFase
  estadoNuevo: EstadoFase
  comentario: string | null
  /**
   * El operativo la retiró de revisión (V25). Hace falta para leer bien el
   * historial: retirar una sub-fase observada deja `PREPARADO → OBSERVADO`, la
   * misma fila que escribe un revisor al observar.
   */
  retirada: boolean
  usuarioId: number
  creadoEn: string
}

export function getIndiceFases(proyectoId: number) {
  return http.get<FaseIndice[]>(`/proyectos/${proyectoId}/fases`).then((r) => r.data)
}

export function getFase(faseId: number) {
  return http.get<Fase>(`/fases/${faseId}`).then((r) => r.data)
}

export function getHistorialFase(faseId: number) {
  return http.get<FaseHistorial[]>(`/fases/${faseId}/historial`).then((r) => r.data)
}

/** Solo operativos (SENIOR/JUNIOR) del proyecto — ADMINISTRADOR tiene bypass. */
export function prepararFase(faseId: number) {
  return http.post<Fase>(`/fases/${faseId}/preparar`).then((r) => r.data)
}

/**
 * Solo operativos, y solo desde `PREPARADO`: deshace un "preparar" por error.
 * Vuelve a `OBSERVADO` si venía de una observación, o a "Por iniciar" si no
 * (ver `estadoAlRetirar`). 409 desde cualquier otro estado, incluido `APROBADO`.
 */
export function retirarFase(faseId: number) {
  return http.post<Fase>(`/fases/${faseId}/retirar`).then((r) => r.data)
}

/** Solo revisores (GERENTE/SUPERVISOR). Transición terminal. */
export function aprobarFase(faseId: number) {
  return http.post<Fase>(`/fases/${faseId}/aprobar`).then((r) => r.data)
}

/** Solo revisores. El comentario es obligatorio (@NotBlank en el backend). */
export function observarFase(faseId: number, comentario: string) {
  return http.post<Fase>(`/fases/${faseId}/observar`, { comentario }).then((r) => r.data)
}
