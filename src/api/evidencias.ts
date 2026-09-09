import { http, TIMEOUT_ARCHIVOS_MS } from '@/api/http'
import { descargarArchivo } from '@/api/descargas'
import type { ContextoEvidencia } from '@/types/domain'

/**
 * Subida genérica de archivos asociados a una sub-fase (GUIA_FRONTEND.md §5).
 *
 * `faseId`, `contexto` y `cicloId` se mandan como **query params**, y el
 * multipart lleva solo `archivo`.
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
  tipoMime: string
  tamanoBytes: number
  /** Solo el id numérico — cruzar contra `GET /proyectos/{id}/miembros` para el nombre. */
  subidoPor: number
  subidoEn: string
}

export interface SubirEvidenciaArgs {
  archivo: File
  faseId: number
  contexto: ContextoEvidencia
  cicloId?: number | null
}

export function subirEvidencia({ archivo, faseId, contexto, cicloId }: SubirEvidenciaArgs) {
  const form = new FormData()
  form.append('archivo', archivo)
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
   * respaldo (`contexto=OTRO`), que existen en las 11 sub-fases: sin esto, el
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

/** Cualquier miembro puede borrar, no solo quien subió. 409 si la fase está APROBADO. */
export function borrarEvidencia(id: number) {
  return http.delete(`/evidencias/${id}`).then(() => undefined)
}

/** Pasa por Blob: el endpoint exige el header Authorization (ver api/descargas). */
export function descargarEvidencia(evidencia: Pick<Evidencia, 'id' | 'nombreArchivo'>) {
  return descargarArchivo(`/evidencias/${evidencia.id}/download`, evidencia.nombreArchivo)
}
