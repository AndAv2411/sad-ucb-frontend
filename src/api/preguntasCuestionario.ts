import { http } from '@/api/http'

/**
 * Las preguntas del cuestionario de control interno de la 3.1, por ciclo (B4 del Dr. Mendoza, backend V48). Cualquier
 * miembro las escribe; gerente, supervisor o socio las aprueban o las rechazan con un motivo. Sin respuestas Sí / No /
 * No aplica: se revisa la pregunta. Los archivos de cuestionario siguen aparte, en las evidencias.
 *
 * Como los riesgos: se listan y se crean colgando de la sub-fase, y se editan, borran y revisan por su id.
 */

export type EstadoPregunta = 'PENDIENTE' | 'APROBADA' | 'RECHAZADA'

export interface PreguntaCuestionario {
  id: number
  faseId: number
  /** `null`: una pregunta sin ciclo (V58), en su sección aparte de la 3.1. */
  cicloId: number | null
  cicloNombre: string | null
  /** Su sección dentro del ciclo (V61, P4), o `null`: sin sección. */
  seccionId: number | null
  /** Su posición en el ciclo (V61, P3). El número que se ve sale de `lib/cuestionario` (`armarCuestionario`). */
  orden: number
  texto: string
  /** La pregunta del banco de la que se copió (V57); `null` si se escribió a mano o la borraron del banco. */
  bancoPreguntaId: number | null
  /** Editar el texto de una aprobada o rechazada la devuelve a `PENDIENTE` (lo hace el backend). */
  estado: EstadoPregunta
  /** Solo en las rechazadas. */
  motivoRechazo: string | null
  revisadoPor: number | null
  revisadoPorNombre: string | null
  revisadoEn: string | null
  creadoPor: number
  creadoPorNombre: string
  creadoEn: string
  /** Va en el próximo `PUT`, `aprobar` o `rechazar`; si no coincide, 409 «Conflicto de edición». */
  version: string
}

export function listarPreguntas(faseId: number) {
  return http.get<PreguntaCuestionario[]>(`/fases/${faseId}/preguntas-cuestionario`).then((r) => r.data)
}

/**
 * Queda `PENDIENTE`. `cicloId: null` = sin ciclo (V58). 400 fuera de la 3.1 o con un ciclo ajeno; 409 con la sub-fase
 * revisada o aprobada.
 */
export function crearPregunta(
  faseId: number,
  body: { cicloId: number | null; texto: string; seccionId?: number | null },
) {
  return http
    .post<PreguntaCuestionario>(`/fases/${faseId}/preguntas-cuestionario`, body)
    .then((r) => r.data)
}

/**
 * Copia preguntas del banco (V57) a un ciclo, o sin ciclo con `cicloId: null` (V58): quedan `PENDIENTE`, a nombre de
 * quien las agrega, con la misma revisión que las escritas a mano. Las que ese destino ya tiene se saltan (`omitidas`).
 * 400 si alguna ya no está en el banco; 409 con la sub-fase revisada o aprobada.
 */
export function agregarDesdeBanco(faseId: number, body: { cicloId: number | null; preguntaIds: number[] }) {
  return http
    .post<{ creadas: PreguntaCuestionario[]; omitidas: number }>(
      `/fases/${faseId}/preguntas-cuestionario/desde-banco`,
      body,
    )
    .then((r) => r.data)
}

export function editarPregunta(id: number, body: { texto: string; version: string }) {
  return http.put<PreguntaCuestionario>(`/preguntas-cuestionario/${id}`, body).then((r) => r.data)
}

export function borrarPregunta(id: number) {
  return http.delete(`/preguntas-cuestionario/${id}`).then(() => undefined)
}

/** Gerente, supervisor o socio. También desde `RECHAZADA`, si se rechazó por error. */
export function aprobarPregunta(id: number, version: string) {
  return http
    .post<PreguntaCuestionario>(`/preguntas-cuestionario/${id}/aprobar`, { version })
    .then((r) => r.data)
}

/** El motivo es obligatorio (400 sin él). Le llega un aviso a quien la escribió. */
export function rechazarPregunta(id: number, motivo: string, version: string) {
  return http
    .post<PreguntaCuestionario>(`/preguntas-cuestionario/${id}/rechazar`, { motivo, version })
    .then((r) => r.data)
}

/**
 * Una sección del cuestionario de la 3.1 (V61, P4 de la presentación del 2026-10-13): agrupa preguntas dentro de un
 * ciclo (`cicloId: null`, de las preguntas sin ciclo) y tiene su propio orden. Borrarla deja sus preguntas sin
 * sección, con su revisión.
 */
export interface SeccionCuestionario {
  id: number
  faseId: number
  cicloId: number | null
  nombre: string
  orden: number
  version: string
}

export function listarSecciones(faseId: number) {
  return http.get<SeccionCuestionario[]>(`/fases/${faseId}/secciones-cuestionario`).then((r) => r.data)
}

/** 400 si el nombre ya existe en el ciclo (sin mirar mayúsculas ni tildes). */
export function crearSeccion(faseId: number, body: { cicloId: number | null; nombre: string }) {
  return http.post<SeccionCuestionario>(`/fases/${faseId}/secciones-cuestionario`, body).then((r) => r.data)
}

export function renombrarSeccion(id: number, body: { nombre: string; version: string }) {
  return http.put<SeccionCuestionario>(`/secciones-cuestionario/${id}`, body).then((r) => r.data)
}

export function borrarSeccion(id: number) {
  return http.delete(`/secciones-cuestionario/${id}`).then(() => undefined)
}

/**
 * El orden completo de un ciclo (V61, P3): sus secciones en orden y todas sus preguntas en orden, cada una con su
 * sección. Tiene que ser exactamente lo que el ciclo tiene; si alguien agregó o quitó algo mientras tanto, 409 «Orden
 * desactualizado» y hay que recargar. No cambia el estado ni la versión de las preguntas: mover no es editar.
 */
export interface OrdenCiclo {
  cicloId: number | null
  secciones: number[]
  preguntas: { id: number; seccionId: number | null }[]
}

export function ordenarCiclo(faseId: number, body: OrdenCiclo) {
  return http.put(`/fases/${faseId}/preguntas-cuestionario/orden`, body).then(() => undefined)
}
