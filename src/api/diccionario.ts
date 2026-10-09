import { http, TIMEOUT_ARCHIVOS_MS, TIMEOUT_IA_MS } from '@/api/http'
import { descargarArchivo } from '@/api/descargas'
import type { CategoriaDiccionario, EstadoIndexacionIa } from '@/types/domain'

/**
 * Diccionario de documentos (Figura 18): plantillas, normativa y videos de
 * apoyo. Es del **sistema**, no de un proyecto — cualquier usuario autenticado
 * lo lee sin ser miembro de nada; solo ADMINISTRADOR agrega y borra (403 para el
 * resto, verificado el 2026-09-08).
 *
 * Dos categorías con formas distintas:
 *
 * - `DOCUMENTO` — archivo subido. `url` es el **endpoint de descarga**, no un
 *   link directo.
 * - `VIDEO` — enlace externo (YouTube, Drive, Vimeo). `url` es el link tal cual
 *   se guardó, y `/download` sobre un video responde 400.
 *
 * Además, el ADMINISTRADOR elige desde acá qué documentos consulta la IA: son su
 * base de conocimiento para el RAG. Ver `incorporarAIa`.
 */

export interface DocumentoDiccionario {
  id: number
  categoria: CategoriaDiccionario
  nombre: string
  /**
   * La **sección** que agrupa el listado (máximo 80 caracteres), no una
   * descripción: el nombre del campo es histórico. La descripción de texto libre
   * es `detalle`.
   */
  descripcion: string | null
  /** Para qué sirve la entrada, en texto libre (2026-09-28). Máximo 5.000. */
  detalle: string | null
  /**
   * Para `VIDEO`, el enlace externo. Para `DOCUMENTO`, la ruta de descarga
   * **incluyendo el prefijo `/api/v1`** — que ya está en el `baseURL` de axios,
   * así que concatenarla daría `/api/v1/api/v1/…`. Por eso la descarga arma la
   * ruta por su cuenta y este campo no se usa para pedir el archivo.
   */
  url: string
  subidoPor: number
  subidoEn: string
  /**
   * Si se puede incorporar a la base de la IA: solo PDF o Word `.docx`, que es
   * de donde el servicio de IA extrae el texto. Lo decide el backend, que es
   * quien conoce el tipo real del archivo.
   */
  admiteIa: boolean
  /** `null` si no forma parte de la base de la IA. */
  estadoIa: EstadoIndexacionIa | null
  /**
   * Cuántos fragmentos tiene hoy en esa base. Si una reindexación falla se
   * conserva el conteo anterior: la IA sigue usando esa versión.
   */
  fragmentosIa: number | null
  /**
   * En qué sugerencias de la IA se consulta (V60, 2026-10-09): códigos de `listarUsosIa`. **Vacía = en todas**,
   * también en las que se agreguen después; el backend guarda «todas las del catálogo» como vacía.
   */
  usosIa: string[]
}

export interface NuevoDocumento {
  categoria: CategoriaDiccionario
  nombre: string
  /** La sección. */
  descripcion: string | null
  /** Opcional: la descripción de texto libre. */
  detalle?: string | null
  /** Solo para `DOCUMENTO`. */
  archivo?: File | null
  /** Solo para `VIDEO`. */
  url?: string | null
}

export function listarDiccionario(categoria?: CategoriaDiccionario | null) {
  return http
    .get<DocumentoDiccionario[]>('/diccionario', {
      params: categoria ? { categoria } : {},
    })
    .then((r) => r.data)
}

/**
 * Alta. Los datos van como query params y el archivo como multipart, igual que
 * en `subirEvidencia` (`@RequestParam` en Spring resuelve de los dos lados).
 *
 * **El cuerpo multipart se manda siempre, incluso vacío para un `VIDEO`.** El
 * endpoint declara `multipart/form-data`, así que una petición sin cuerpo se
 * rechaza antes de llegar a la validación ("Content-Type is not supported") y
 * nunca se ve el motivo real. Con un `FormData` vacío el mismo caso responde lo
 * que corresponde: "Los documentos de categoría VIDEO requieren una url". Es la
 * razón de que el `FormData` se cree fuera del `if`.
 *
 * (Hasta el 2026-09-08 ese rechazo llegaba como **500** en vez de 400, porque
 * tres excepciones de Spring MVC caían en el catch-all genérico del backend. Ya
 * está corregido allá, pero mandar el cuerpo sigue siendo lo correcto acá.)
 */
export function crearDocumento({
  categoria,
  nombre,
  descripcion,
  detalle,
  archivo,
  url,
}: NuevoDocumento) {
  const form = new FormData()
  if (archivo) form.append('archivo', archivo)
  // La descripción va en el cuerpo y no en la URL como el resto. El backend
  // rechaza con 400 una petición cuya URL pase de unos 8 KB (medido el
  // 2026-09-28: 8.046 bytes ya fallan). 5.000 caracteres de texto común ocupan
  // ~6 KB codificados y pasan raspando, pero cada tilde o salto de línea ocupa
  // de 3 a 6 bytes: una descripción con muchas llega a 30 KB. Spring la lee
  // igual con `@RequestParam`, venga de la query o del multipart.
  if (detalle) form.append('detalle', detalle)

  return http
    .post<DocumentoDiccionario>('/diccionario', form, {
      params: {
        categoria,
        nombre,
        ...(descripcion ? { descripcion } : {}),
        ...(url ? { url } : {}),
      },
      timeout: TIMEOUT_ARCHIVOS_MS,
    })
    .then((r) => r.data)
}

/** Lo que se puede editar de una entrada: ni la categoría ni el archivo. */
export interface DocumentoEditado {
  nombre: string
  /** La sección. */
  descripcion: string | null
  detalle: string | null
  /** Solo en un `VIDEO`; en un `DOCUMENTO` tiene que ir `null`. */
  url: string | null
}

/**
 * Edición (2026-09-28). Reemplazo completo de los datos editables: lo que va en
 * `null` queda vacío. No toca el archivo, así que tampoco el estado de la
 * entrada en la base de conocimientos de la IA.
 */
export function actualizarDocumento(id: number, datos: DocumentoEditado) {
  return http.put<DocumentoDiccionario>(`/diccionario/${id}`, datos).then((r) => r.data)
}

export function borrarDocumento(id: number) {
  return http.delete(`/diccionario/${id}`).then(() => undefined)
}

/**
 * Descarga un `DOCUMENTO`. Sobre un `VIDEO` el backend responde 400: usar la
 * `url` del listado, que ya es el enlace externo.
 *
 * Desde la migración V14 el backend guarda el nombre del archivo original y el
 * `Content-Disposition` sale con extensión (`filename="Plantilla de MPA.pdf"`).
 * Los registros **anteriores** a esa migración no tienen ese dato y siguen
 * bajando sin extensión — verificado el 2026-09-08 con los que ya estaban en la
 * base. Para esos, `descargarArchivo` la completa a partir del tipo real de la
 * respuesta.
 */
export function descargarDocumento(doc: Pick<DocumentoDiccionario, 'id' | 'nombre'>) {
  return descargarArchivo(`/diccionario/${doc.id}/download`, doc.nombre)
}

/**
 * Incorpora el documento a la base de la IA, o lo reindexa si ya estaba (solo
 * ADMINISTRADOR). El backend manda el archivo al servicio de IA y **responde recién
 * cuando terminó de indexarlo**, así que la petición puede durar minutos: de ahí
 * el tope largo. Devuelve el documento con su estado nuevo.
 *
 * Errores esperables: 503 si el servicio de IA no está disponible (el documento
 * queda en `ERROR`), y 400 si el formato no se admite o el servicio rechazó el
 * archivo (por ejemplo, un PDF escaneado, sin texto).
 */
export function incorporarAIa(id: number) {
  return http
    .post<DocumentoDiccionario>(`/diccionario/${id}/ia`, undefined, { timeout: TIMEOUT_IA_MS })
    .then((r) => r.data)
}

/**
 * Saca el documento de la base de la IA; el documento sigue en el diccionario.
 * Sobre uno que no estaba incorporado no hace nada.
 */
export function retirarDeIa(id: number) {
  return http
    .delete<DocumentoDiccionario>(`/diccionario/${id}/ia`, { timeout: TIMEOUT_IA_MS })
    .then((r) => r.data)
}

/** Qué hay en la base de conocimientos, según el servicio de IA (2026-10-08). Solo el ADMINISTRADOR; 503 si la IA no está. */
export interface EstadoBaseIa {
  documentos: number
  fragmentos: number
  /** Fragmentos de otro modelo de embeddings: la búsqueda los ignora hasta que se reindexen. */
  desactualizados: number
  modeloEmbeddings: string
}

export function estadoBaseIa() {
  return http.get<EstadoBaseIa>('/diccionario/ia/base').then((r) => r.data)
}

/** Un uso de la IA al que se puede limitar un documento (V60): el catálogo lo da el backend. */
export interface UsoIa {
  codigo: string
  etiqueta: string
}

export function listarUsosIa() {
  return http.get<UsoIa[]>('/diccionario/ia/usos').then((r) => r.data)
}

/** Solo el ADMINISTRADOR. Vacío = en todas las sugerencias; 400 con un código que no existe. */
export function cambiarUsosIa(id: number, usos: string[]) {
  return http.put<DocumentoDiccionario>(`/diccionario/${id}/ia/usos`, { usos }).then((r) => r.data)
}
