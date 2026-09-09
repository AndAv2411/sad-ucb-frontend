import { http, TIMEOUT_ARCHIVOS_MS } from '@/api/http'
import { descargarArchivo } from '@/api/descargas'

/**
 * Memorándum de Planificación de Auditoría — sub-fase 5.2 (Figura 31).
 *
 * Tres operaciones y ninguna se parece a las de las otras sub-fases: no hay un
 * formulario que guardar, sino un documento que se **genera** y otro que se
 * **sube**.
 *
 * Verificado contra el backend el 2026-09-08:
 *
 * - `GET /mpa` responde 200 siempre, con `bloqueado=false` mientras no se haya
 *   subido nada — nunca 404.
 * - `GET /mpa/borrador` devuelve el `.docx` armado al vuelo con lo que haya
 *   cargado en las fases anteriores. Se puede pedir con el proyecto recién
 *   creado: las secciones sin datos salen como `(pendiente)`. **No se persiste
 *   como evidencia**, se regenera en cada llamada.
 * - `POST /mpa/final` marca `bloqueado=true` en el mismo paso. No hay una acción
 *   separada de "bloquear".
 *
 * Dos cosas que el backend **no** hace y que la UI tiene que compensar:
 *
 * 1. Ninguno de los tres endpoints valida que la fase sea la 5.2 — sobre
 *    cualquier otra responden 200 igual. Por eso esto se monta solo desde
 *    `lib/fases`, y no se ofrece en el resto.
 * 2. `POST /mpa/final` es **repetible**: subir de nuevo responde 200 y deja
 *    *otra* evidencia `MPA_FINAL`, sin reemplazar la anterior. La pantalla lista
 *    las versiones subidas para que se vea cuál quedó y se pueda borrar la vieja.
 */

export interface Mpa {
  bloqueado: boolean
  /** `null` mientras no se haya subido la versión final. */
  fechaBloqueo: string | null
}

export function getMpa(faseId: number) {
  return http.get<Mpa>(`/fases/${faseId}/mpa`).then((r) => r.data)
}

/**
 * Descarga el borrador `.docx`. Pasa por Blob porque el endpoint exige el
 * header `Authorization` (ver `api/descargas`); el backend ya manda el nombre
 * en el `Content-Disposition` (`mpa-borrador.docx`).
 */
export function descargarBorradorMpa(faseId: number) {
  return descargarArchivo(`/fases/${faseId}/mpa/borrador`, 'mpa-borrador.docx')
}

/**
 * Sube la versión final y bloquea la fase. Rige la whitelist de MIME de
 * evidencias (PDF, imágenes, Word y Excel): un `.txt` responde 400.
 */
export function subirMpaFinal(faseId: number, archivo: File) {
  const form = new FormData()
  form.append('archivo', archivo)
  return http
    .post<Mpa>(`/fases/${faseId}/mpa/final`, form, { timeout: TIMEOUT_ARCHIVOS_MS })
    .then((r) => r.data)
}
