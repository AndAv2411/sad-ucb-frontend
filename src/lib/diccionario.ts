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
 * SUPERADMIN puede dar de alta un video, así que el riesgo es bajo, pero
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
 * "nomenclatura libre": el SUPERADMIN escribe ahí a qué familia pertenece el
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
