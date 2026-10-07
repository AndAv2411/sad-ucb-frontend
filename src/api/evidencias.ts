import { http, TIMEOUT_ARCHIVOS_MS } from '@/api/http'
import { descargarArchivo, traerArchivo } from '@/api/descargas'
import type { ContextoEvidencia } from '@/types/domain'

/**
 * Subida genérica de archivos asociados a una sub-fase (GUIA_FRONTEND.md §5).
 *
 * `faseId`, `contexto` y `cicloId` se mandan como **query params**, y el
 * multipart lleva `archivo` y, si se escribió, `descripcion`. La descripción va
 * en el cuerpo y no en la URL porque es texto libre del usuario: con tildes y
 * hasta 500 caracteres, no tiene nada que hacer en la query string (ni en los
 * logs de acceso que la registran).
 *
 * Aclaración, porque el OpenAPI puede confundir: el backend los declara con
 * `@RequestParam`, que en una petición multipart Spring resuelve **tanto** de
 * la query string **como** de las partes del formulario. O sea que las dos
 * formas funcionan (verificado con subidas reales el 2026-09-04, `201` en
 * ambas); `GUIA_FRONTEND.md` §1, que describe la variante multipart, también es
 * correcta. Springdoc los renderiza como `in: query` porque no sabe expresar
 * ese doble origen, no porque la otra forma esté prohibida.
 */

export interface Evidencia {
  id: number
  proyectoId: number
  faseId: number
  cicloId: number | null
  contexto: ContextoEvidencia
  nombreArchivo: string
  /** Opcional, desde el 2026-09-22 (V24). `null` si no se escribió. */
  descripcion: string | null
  tipoMime: string
  tamanoBytes: number
  /** Solo el id numérico — cruzar contra `GET /proyectos/{id}/miembros` para el nombre. */
  subidoPor: number
  subidoEn: string
  /**
   * Versiones (2026-09-30, backend V38): 1 en el archivo original; cada versión nueva suma uno. El
   * listado trae solo la vigente; las anteriores, `listarVersiones`.
   */
  version: number
  /** La versión que esta reemplaza, o `null`. */
  anteriorId: number | null
  /** No nulo en una versión ya reemplazada: solo aparece en el historial. */
  reemplazadaEn: string | null
}

export interface SubirEvidenciaArgs {
  archivo: File
  faseId: number
  contexto: ContextoEvidencia
  cicloId?: number | null
  /** En blanco no se manda: el backend lo guardaría como `null` de todas formas. */
  descripcion?: string | null
}

export function subirEvidencia({
  archivo,
  faseId,
  contexto,
  cicloId,
  descripcion,
}: SubirEvidenciaArgs) {
  const form = new FormData()
  form.append('archivo', archivo)
  const texto = descripcion?.trim()
  if (texto) form.append('descripcion', texto)
  return http
    .post<Evidencia>('/evidencias', form, {
      params: { faseId, contexto, ...(cicloId ? { cicloId } : {}) },
      // Hasta 25 MB: no entra en el tope general de 30 s.
      timeout: TIMEOUT_ARCHIVOS_MS,
    })
    .then((r) => r.data)
}

export interface ListarEvidenciasArgs {
  contexto?: ContextoEvidencia
  cicloId?: number | null
  /**
   * Recorta a una sola sub-fase. Importa sobre todo para los documentos de
   * respaldo (`contexto=OTRO`), que existen en las 12 sub-fases: sin esto, el
   * listado por proyecto los traería todos mezclados en cada pantalla.
   */
  faseId?: number | null
}

/** Lista **por proyecto**; los tres filtros son opcionales y combinables. */
export function listarEvidencias(proyectoId: number, args: ListarEvidenciasArgs = {}) {
  return http
    .get<Evidencia[]>(`/proyectos/${proyectoId}/evidencias`, {
      params: {
        ...(args.contexto ? { contexto: args.contexto } : {}),
        ...(args.cicloId ? { cicloId: args.cicloId } : {}),
        ...(args.faseId ? { faseId: args.faseId } : {}),
      },
    })
    .then((r) => r.data)
}

/**
 * Borrado lógico (2026-09-22): el backend conserva la fila y el archivo, solo deja de listarla
 * y de poder descargarse. **Solo quien la subió puede borrarla** — 403 para cualquier otro
 * miembro del proyecto, incluido un revisor; `esAutorDeEvidencia` (`lib/evidencias.ts`) decide si
 * mostrar el botón. 409 si la fase está revisada o aprobada. Con versiones se borra la vigente y la
 * anterior vuelve a serlo (409 si se intenta borrar una ya reemplazada).
 */
export function borrarEvidencia(id: number) {
  return http.delete(`/evidencias/${id}`).then(() => undefined)
}

/**
 * Versión nueva de un archivo (2026-09-30): cualquier miembro, aunque lo haya subido otro. Hereda
 * sub-fase, contexto y ciclo; sin descripción conserva la anterior. 409 «Versión no disponible» si
 * ya la reemplazó otra o si el contexto no admite versiones.
 */
export function subirNuevaVersion(id: number, archivo: File, descripcion?: string | null) {
  const form = new FormData()
  form.append('archivo', archivo)
  const texto = descripcion?.trim()
  if (texto) form.append('descripcion', texto)
  return http
    .post<Evidencia>(`/evidencias/${id}/versiones`, form, { timeout: TIMEOUT_ARCHIVOS_MS })
    .then((r) => r.data)
}

/** De la vigente a la original, sin las borradas. Cada una se descarga con su propio id. */
export function listarVersiones(id: number) {
  return http.get<Evidencia[]>(`/evidencias/${id}/versiones`).then((r) => r.data)
}

/** El archivo de una evidencia como Blob, sin descargarlo: para abrir un flujograma en draw.io (B4b). */
export function traerEvidencia(id: number) {
  return traerArchivo(`/evidencias/${id}/download`)
}

/** Pasa por Blob: el endpoint exige el header Authorization (ver api/descargas). */
export function descargarEvidencia(evidencia: Pick<Evidencia, 'id' | 'nombreArchivo'>) {
  return descargarArchivo(`/evidencias/${evidencia.id}/download`, evidencia.nombreArchivo)
}
