import { http, TIMEOUT_ARCHIVOS_MS } from '@/api/http'

/**
 * Hallazgos de auditoría — CRUD **del proyecto**, no de una sub-fase.
 *
 * Es la estructura clásica de un hallazgo (condición, criterio, causa, efecto,
 * recomendación). Los cinco campos son texto libre y **todos opcionales en el
 * backend**: un `POST {}` responde 201 con los cinco en `null` (verificado el
 * 2026-09-08). Eso permitiría llenar la tabla de filas vacías, así que la
 * validación de "al menos uno" la pone el frontend — ver `schemas/hallazgo`.
 *
 * Permisos verificados: cualquier **miembro** del proyecto crea, edita y borra
 * **cualquier** hallazgo, no solo los propios. `creadoPor` es informativo, no
 * un dueño. Un no-miembro recibe 403.
 *
 * **Revisión (V64, P5 de la presentación del 2026-10-13):** gerente, supervisor o socio lo aceptan o lo rechazan con
 * motivo, como las preguntas de la 3.1. Un rechazado **queda como registro**: no se edita ni se borra (409 «Hallazgo
 * rechazado»), pero se puede aceptar después. Editar el texto de uno aceptado lo vuelve a pendiente.
 */
export type EstadoHallazgo = 'PENDIENTE' | 'ACEPTADO' | 'RECHAZADO'

export interface HallazgoCampos {
  condicion: string | null
  criterio: string | null
  causa: string | null
  efecto: string | null
  recomendacion: string | null
}

/** V67 (lote 1 de la revisión de AuditBrain, 2026-11-07): opcional. */
export type ImpactoHallazgo = 'BAJO' | 'MEDIO' | 'ALTO'

/** El impacto y si es una debilidad de control interno (V67). Editarlos en uno aceptado lo vuelve a pendiente. */
export interface ClasificacionHallazgo {
  impacto: ImpactoHallazgo | null
  debilidadControlInterno: boolean
}

/**
 * Un archivo de un hallazgo (V65, P6), en su versión vigente. `propio`: se subió al hallazgo (quitarlo lo borra); si no,
 * es de la sub-fase `faseCodigo` y quitarlo solo lo desvincula.
 */
export interface ArchivoHallazgo {
  evidenciaId: number
  nombreArchivo: string
  tipoMime: string | null
  tamanoBytes: number | null
  faseId: number | null
  faseCodigo: string | null
  propio: boolean
  subidoPor: number
  subidoEn: string
}

export interface Hallazgo extends HallazgoCampos, ClasificacionHallazgo {
  id: number
  proyectoId: number
  estado: EstadoHallazgo
  motivoRechazo: string | null
  revisadoPor: number | null
  revisadoPorNombre: string | null
  revisadoEn: string | null
  /** Solo el id — cruzar contra `GET /proyectos/{id}/miembros` para el nombre. */
  creadoPor: number
  creadoEn: string
  /** Para editar y revisar: con otra, 409 «Conflicto de edición». */
  version: string
  archivos: ArchivoHallazgo[]
}

export function listarHallazgos(proyectoId: number) {
  return http.get<Hallazgo[]>(`/proyectos/${proyectoId}/hallazgos`).then((r) => r.data)
}

export function crearHallazgo(proyectoId: number, body: HallazgoCampos & ClasificacionHallazgo) {
  return http.post<Hallazgo>(`/proyectos/${proyectoId}/hallazgos`, body).then((r) => r.data)
}

/** Ojo con la ruta: la edición **no** cuelga del proyecto, va por el id suelto. Uno rechazado, 409. */
export function actualizarHallazgo(id: number, body: HallazgoCampos & ClasificacionHallazgo & { version: string }) {
  return http.put<Hallazgo>(`/hallazgos/${id}`, body).then((r) => r.data)
}

export function borrarHallazgo(id: number) {
  return http.delete(`/hallazgos/${id}`).then(() => undefined)
}

/** Gerente, supervisor o socio. También desde rechazado, si se rechazó por error. */
export function aceptarHallazgo(id: number, version: string) {
  return http.post<Hallazgo>(`/hallazgos/${id}/aceptar`, { version }).then((r) => r.data)
}

/** El motivo es obligatorio (400 sin él). Le llega un aviso a quien lo escribió. */
export function rechazarHallazgo(id: number, motivo: string, version: string) {
  return http.post<Hallazgo>(`/hallazgos/${id}/rechazar`, { motivo, version }).then((r) => r.data)
}

/** Sube un archivo al hallazgo (mismas reglas que las evidencias). Devuelve sus archivos. 409 si está rechazado. */
export function subirArchivoHallazgo(id: number, archivo: File) {
  const form = new FormData()
  form.append('archivo', archivo)
  return http
    .post<ArchivoHallazgo[]>(`/hallazgos/${id}/archivos`, form, { timeout: TIMEOUT_ARCHIVOS_MS })
    .then((r) => r.data)
}

/**
 * Vincula un archivo ya subido en una sub-fase del mismo proyecto, que sigue siendo de ella (400 si es de otro proyecto
 * o de otro hallazgo). Vincularlo dos veces no lo repite.
 */
export function vincularArchivoHallazgo(id: number, evidenciaId: number) {
  return http.post<ArchivoHallazgo[]>(`/hallazgos/${id}/vinculos`, { evidenciaId }).then((r) => r.data)
}

/** Uno subido al hallazgo se borra; uno vinculado solo se desvincula. */
export function quitarArchivoHallazgo(id: number, evidenciaId: number) {
  return http.delete(`/hallazgos/${id}/archivos/${evidenciaId}`).then(() => undefined)
}
