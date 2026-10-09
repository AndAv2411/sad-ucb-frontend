import type { DocumentoDiccionario } from '@/api/diccionario'

/**
 * Reglas del diccionario que no dependen de Vue: qué enlace es seguro abrir,
 * cuál se puede incrustar, y cómo se agrupa el listado.
 *
 * El backend guarda la `url` de un `VIDEO` como texto libre, sin validar el
 * esquema ni el proveedor. Todo lo que se haga con ella —abrirla o meterla en
 * un `<iframe>`— pasa primero por acá.
 */

// --- Enlaces --------------------------------------------------------------

/**
 * ¿Es seguro poner esta url en un `href` o en un `src`?
 *
 * Solo `http` y `https`. La guarda existe porque `v-bind:href` **no sanea**:
 * una url guardada como `javascript:…` se ejecutaría al hacer clic. Hoy solo un
 * ADMINISTRADOR puede dar de alta un video, así que el riesgo es bajo, pero
 * depender de eso sería confiar en que ninguna cuenta de administrador se
 * comprometa nunca.
 */
export function esEnlaceSeguro(url: string | null | undefined): boolean {
  if (!url) return false
  try {
    const protocolo = new URL(url).protocol
    return protocolo === 'http:' || protocolo === 'https:'
  } catch {
    // `new URL` tira si la cadena no es una url absoluta (ej. "www.youtube.com").
    return false
  }
}

/**
 * Convierte el enlace de un video en su url incrustable, o `null` si el
 * proveedor no se reconoce.
 *
 * Solo se incrustan proveedores conocidos —YouTube, Vimeo y Google Drive—
 * porque un `<iframe>` apuntando a un dominio cualquiera es código de terceros
 * corriendo dentro de la app. Lo que no se reconoce **no falla**: se muestra
 * como enlace externo, que es la degradación correcta.
 *
 * De YouTube se usa `youtube-nocookie.com`: mismo reproductor, sin cookies de
 * seguimiento hasta que el usuario le da play.
 */
export function urlIncrustable(url: string | null | undefined): string | null {
  if (!esEnlaceSeguro(url)) return null

  const u = new URL(url as string)
  const host = u.hostname.replace(/^www\./, '')

  if (host === 'youtu.be') {
    const id = u.pathname.slice(1)
    return id ? `https://www.youtube-nocookie.com/embed/${id}` : null
  }

  if (host === 'youtube.com' || host === 'm.youtube.com' || host === 'youtube-nocookie.com') {
    // /watch?v=ID, /shorts/ID y /embed/ID son las tres formas que se pegan.
    const id = u.searchParams.get('v') ?? /^\/(?:shorts|embed)\/([^/?]+)/.exec(u.pathname)?.[1]
    return id ? `https://www.youtube-nocookie.com/embed/${id}` : null
  }

  if (host === 'vimeo.com') {
    const id = /^\/(\d+)/.exec(u.pathname)?.[1]
    return id ? `https://player.vimeo.com/video/${id}` : null
  }

  if (host === 'drive.google.com') {
    const id = /^\/file\/d\/([^/]+)/.exec(u.pathname)?.[1]
    return id ? `https://drive.google.com/file/d/${id}/preview` : null
  }

  return null
}

// --- Agrupación -----------------------------------------------------------

export interface GrupoDiccionario {
  titulo: string
  documentos: DocumentoDiccionario[]
}

/** Título del grupo de lo que no tiene `descripcion`. */
export const SIN_CATEGORIA = 'Sin clasificar'

/**
 * Agrupa el listado por `descripcion`, que en este módulo funciona como
 * "nomenclatura libre": el ADMINISTRADOR escribe ahí a qué familia pertenece el
 * documento ("Plantillas del MPA", "Normativa NIA") y eso arma las secciones.
 *
 * Se compara sin distinguir mayúsculas ni espacios de más, para que
 * "Plantillas MPA" y "plantillas mpa " no salgan como dos grupos; el título que
 * se muestra es el de la primera aparición. Los grupos van alfabéticos y el de
 * los sueltos siempre al final, para que no encabece la pantalla.
 */
export function agruparPorDescripcion(documentos: DocumentoDiccionario[]): GrupoDiccionario[] {
  const grupos = new Map<string, GrupoDiccionario>()

  for (const doc of documentos) {
    const titulo = doc.descripcion?.trim() || SIN_CATEGORIA
    const clave = titulo.toLocaleLowerCase('es')
    const grupo = grupos.get(clave) ?? { titulo, documentos: [] }
    grupo.documentos.push(doc)
    grupos.set(clave, grupo)
  }

  return [...grupos.values()].sort((a, b) => {
    if (a.titulo === SIN_CATEGORIA) return 1
    if (b.titulo === SIN_CATEGORIA) return -1
    return a.titulo.localeCompare(b.titulo, 'es')
  })
}

// --- Base de conocimiento de la IA ----------------------------------------

export interface EstadoIaVisible {
  etiqueta: string
  severidad: 'success' | 'info' | 'warn' | 'danger'
  /** Aclaración breve que va junto a la etiqueta, si hace falta. */
  detalle: string | null
}

/**
 * Cómo se muestra el estado de un documento en la base de la IA, o `null` si no
 * forma parte de ella.
 *
 * El caso delicado es un `ERROR` **con** fragmentos: falló una reindexación,
 * pero el servicio de IA reemplaza los fragmentos de forma atómica, así que la
 * IA sigue usando la versión anterior. Mostrar solo "Error" haría creer que el
 * documento salió de la base.
 */
/**
 * A qué sugerencias de la IA está limitado un documento (V60), en palabras: «Asuntos clave (5.1)» o «Riesgos (4.3) y
 * Programa de auditoría (5.3)»; `null` si no está limitado (la IA lo consulta en todas). Un código que el catálogo no
 * trae se muestra tal cual: no se esconde.
 */
export function textoUsosIa(usos: readonly string[], catalogo: readonly { codigo: string; etiqueta: string }[]) {
  if (!usos.length) return null
  const nombres = usos.map((u) => catalogo.find((c) => c.codigo === u)?.etiqueta ?? u)
  return nombres.length === 1
    ? nombres[0]!
    : `${nombres.slice(0, -1).join(', ')} y ${nombres[nombres.length - 1]}`
}

export function estadoIaVisible(
  doc: Pick<DocumentoDiccionario, 'estadoIa' | 'fragmentosIa'>,
): EstadoIaVisible | null {
  switch (doc.estadoIa) {
    case null:
      return null
    case 'INDEXANDO':
      return { etiqueta: 'Indexando…', severidad: 'info', detalle: null }
    case 'INDEXADO':
      return {
        etiqueta: 'En la base de la IA',
        severidad: 'success',
        detalle: contarFragmentos(doc.fragmentosIa),
      }
    case 'ERROR':
      return doc.fragmentosIa == null
        ? { etiqueta: 'No se pudo indexar', severidad: 'danger', detalle: null }
        : {
            etiqueta: 'Falló la actualización',
            severidad: 'warn',
            detalle: `la IA sigue usando la versión anterior (${contarFragmentos(doc.fragmentosIa)})`,
          }
  }
}

function contarFragmentos(n: number | null): string | null {
  if (n == null) return null
  return n === 1 ? '1 fragmento' : `${n.toLocaleString('es')} fragmentos`
}

// --- Vista de biblioteca (2026-10-02) ---------------------------------------

/** Qué se muestra: todo, un tipo, o solo lo que consulta la IA. */
export type VistaDiccionario = 'TODO' | 'DOCUMENTO' | 'VIDEO' | 'IA'

/**
 * ¿La IA consulta hoy este documento? Sí si está indexado, y también si falló una reindexación pero conserva los
 * fragmentos anteriores (ver `estadoIaVisible`): la IA sigue usando esa versión.
 */
export function usadoPorIa(doc: Pick<DocumentoDiccionario, 'estadoIa' | 'fragmentosIa'>): boolean {
  return doc.estadoIa === 'INDEXADO' || (doc.estadoIa === 'ERROR' && doc.fragmentosIa != null)
}

/** Cuántos hay en cada vista, para mostrarlo en el filtro. */
export function contarPorVista(documentos: DocumentoDiccionario[]): Record<VistaDiccionario, number> {
  return {
    TODO: documentos.length,
    DOCUMENTO: documentos.filter((d) => d.categoria === 'DOCUMENTO').length,
    VIDEO: documentos.filter((d) => d.categoria === 'VIDEO').length,
    IA: documentos.filter(usadoPorIa).length,
  }
}

/**
 * Filtra por vista y por texto. El texto se busca en el nombre, la sección y el detalle, sin distinguir mayúsculas:
 * quien escribe «plantilla» espera encontrar la sección entera, y el detalle dice dónde se usa cada entrada («4.3»).
 */
export function filtrarDiccionario(
  documentos: DocumentoDiccionario[],
  vista: VistaDiccionario,
  texto: string,
): DocumentoDiccionario[] {
  const buscado = texto.trim().toLocaleLowerCase('es')
  return documentos.filter((d) => {
    if (vista === 'DOCUMENTO' && d.categoria !== 'DOCUMENTO') return false
    if (vista === 'VIDEO' && d.categoria !== 'VIDEO') return false
    if (vista === 'IA' && !usadoPorIa(d)) return false
    if (!buscado) return true
    return `${d.nombre} ${d.descripcion ?? ''} ${d.detalle ?? ''}`.toLocaleLowerCase('es').includes(buscado)
  })
}

/** De qué sitio es un video, para la portada. `null` si no se reconoce. */
export function proveedorDeVideo(url: string | null | undefined): string | null {
  if (!esEnlaceSeguro(url)) return null
  const host = new URL(url as string).hostname.replace(/^(www\.|m\.)/, '')
  if (host === 'youtu.be' || host === 'youtube.com' || host === 'youtube-nocookie.com') return 'YouTube'
  if (host === 'vimeo.com') return 'Vimeo'
  if (host === 'drive.google.com') return 'Google Drive'
  return null
}

/**
 * Si la base de la IA puede tener fragmentos de este documento: espejo de `puedeTenerFragmentos` del backend. Un
 * documento incorporado, uno que se está reindexando o uno cuya reindexación falló conservan los anteriores; uno que
 * falló la primera vez no tiene ninguno.
 */
export function tieneFragmentosIa(doc: Pick<DocumentoDiccionario, 'estadoIa' | 'fragmentosIa'>): boolean {
  if (doc.estadoIa == null) return false
  return doc.estadoIa !== 'ERROR' || doc.fragmentosIa != null
}

/**
 * Lo que agrega la confirmación de borrado de un documento de la base de la IA (2026-10-08): que también sale de la
 * base y, si era el único, que las sugerencias quedarán sin respaldo normativo. `''` si no estaba en la base.
 */
export function avisoBorradoIa(
  doc: Pick<DocumentoDiccionario, 'id' | 'estadoIa' | 'fragmentosIa'>,
  todos: readonly Pick<DocumentoDiccionario, 'id' | 'estadoIa' | 'fragmentosIa'>[],
): string {
  if (!tieneFragmentosIa(doc)) return ''
  const otros = todos.filter((d) => d.id !== doc.id && tieneFragmentosIa(d)).length
  return otros
    ? ' También sale de la base de conocimientos de la IA.'
    : ' También sale de la base de conocimientos de la IA, y es el único que tiene: las sugerencias de la IA saldrán sin respaldo normativo.'
}
