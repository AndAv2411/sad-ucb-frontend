import { http } from '@/api/http'
import type { EstadoFase } from '@/types/domain'

/**
 * Sub-fases y su máquina de estados (GUIA_FRONTEND.md §1).
 *
 * `NULL`/`OBSERVADO` → `PREPARADO` → `REVISADO` → `APROBADO`: tres firmas desde
 * el 2026-09-30 (backend V37). Elabora cualquier miembro, revisa el gerente o el
 * supervisor, aprueba el socio. `APROBADO` es **terminal**: no hay endpoint para
 * desaprobar. Con la fase revisada o aprobada, todos los endpoints de contenido
 * (PUT del formulario, subir/borrar evidencia) responden 409.
 *
 * Vueltas atrás: de `PREPARADO`, **retirar** (quien elaboró); de `REVISADO`,
 * **deshacer la revisión** (el revisor); de las dos, **observar** (revisores o
 * socio, con comentario).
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
  /** Las tres firmas, con el nombre ya resuelto (2026-09-30). */
  preparadoPor: number | null
  preparadoPorNombre: string | null
  preparadoEn: string | null
  revisadoPor: number | null
  revisadoPorNombre: string | null
  revisadoEn: string | null
  aprobadoPor: number | null
  aprobadoPorNombre: string | null
  aprobadoEn: string | null
  /** Quién observó por última vez. */
  observadoPor: number | null
  observadoPorNombre: string | null
  observadoEn: string | null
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
  /** Quién hizo el paso (2026-09-30). */
  usuarioNombre: string | null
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

/** Cualquier miembro del proyecto (desde el 2026-09-30; antes solo SENIOR/JUNIOR). */
export function prepararFase(faseId: number) {
  return http.post<Fase>(`/fases/${faseId}/preparar`).then((r) => r.data)
}

/**
 * Cualquier miembro, y solo desde `PREPARADO`: deshace un "preparar" por error.
 * Vuelve a `OBSERVADO` si venía de una observación, o a "Por iniciar" si no
 * (ver `estadoAlRetirar`). 409 desde cualquier otro estado, incluido `APROBADO`.
 */
/** Consultas a la IA del proyecto de una sub-fase. `limite` 0: sin límite. */
export interface UsoConsultasIa {
  usadas: number
  limite: number
  restantes: number
}

export function getUsoConsultasIa(faseId: number) {
  return http.get<UsoConsultasIa>(`/fases/${faseId}/consultas-ia`).then((r) => r.data)
}

export function retirarFase(faseId: number) {
  return http.post<Fase>(`/fases/${faseId}/retirar`).then((r) => r.data)
}

/** GERENTE, SUPERVISOR o SOCIO, desde `PREPARADO`. Bloquea el contenido hasta que apruebe el socio. */
export function revisarFase(faseId: number) {
  return http.post<Fase>(`/fases/${faseId}/revisar`).then((r) => r.data)
}

/** Solo revisores, desde `REVISADO`: la devuelve a `PREPARADO` (un "revisar" por error). */
export function deshacerRevisionFase(faseId: number) {
  return http.post<Fase>(`/fases/${faseId}/deshacer-revision`).then((r) => r.data)
}

/** Solo el SOCIO, desde `REVISADO`. Transición terminal. */
export function aprobarFase(faseId: number) {
  return http.post<Fase>(`/fases/${faseId}/aprobar`).then((r) => r.data)
}

/** Revisores o socio, desde `PREPARADO` o `REVISADO`. El comentario es obligatorio. */
export function observarFase(faseId: number, comentario: string) {
  return http.post<Fase>(`/fases/${faseId}/observar`, { comentario }).then((r) => r.data)
}
