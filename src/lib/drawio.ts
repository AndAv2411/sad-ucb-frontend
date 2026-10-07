import { nombreComparable } from '@/lib/ciclos'

/**
 * El editor de flujogramas de la 3.2 (B4b del Dr. Mendoza, 2026-10-06): draw.io servido en local desde su propio
 * contenedor (`docker-compose.yml` del backend, puerto 8090) y embebido en un iframe con el protocolo `embed=1&proto=json`.
 *
 * Lo verificado contra draw.io 32.2.0 (sonda por CDP, 2026-10-06): el editor manda `init` y espera un `load` (con `xml`
 * o con `xmlpng`, un PNG que lleva el diagrama adentro); «Guardar y salir» manda `save` con `exit: true`; pedirle
 * `export` con `format: 'xmlpng'` devuelve `data`, el PNG como data URL, con el diagrama en un bloque de texto `mxfile`.
 * Ninguna petición sale de localhost.
 */

/**
 * Dónde está draw.io. Sin la variable **o con la variable vacía**, el puerto del `docker-compose.yml`: con `??`, una
 * `VITE_DRAWIO_URL=` vacía daba `''` y `new URL('')` rompía el editor al abrirlo (revisión de código, 2026-10-06).
 */
export const DRAWIO_URL: string = (import.meta.env.VITE_DRAWIO_URL as string | undefined) || 'http://localhost:8090'

/**
 * Cuánto se espera a que el editor responda (`init`) antes de decir que no está disponible: el contenedor apagado o una
 * dirección equivocada dejaban la ventana en «Abriendo el editor…» para siempre.
 */
export const ESPERA_EDITOR_MS = 20_000

/** Cuánto de un PNG se lee para saber si lleva el diagrama: los bloques de texto van al principio. */
export const LECTURA_CABECERA_PNG = 1024 * 1024

/**
 * La URL del editor embebido. `stealth=1` apaga lo que podría salir a internet; `noSaveBtn=1` + `saveAndExit=1` dejan
 * un solo «Guardar y salir»; `ui` elige la interfaz clásica, clara u oscura según el tema de la aplicación.
 */
export function urlDelEditor(base: string, oscuro: boolean): string {
  const params = new URLSearchParams({
    embed: '1',
    proto: 'json',
    spin: '1',
    stealth: '1',
    lang: 'es',
    noSaveBtn: '1',
    saveAndExit: '1',
  })
  // La interfaz clásica, con el panel de figuras siempre a la vista: la de por defecto lo esconde y hay que descubrir
  // cómo abrirlo (lo encontró la prueba en el navegador, 2026-10-06).
  params.set('ui', oscuro ? 'dark' : 'kennedy')
  return `${base.replace(/\/+$/, '')}/?${params.toString()}`
}

/** El origen exacto al que se le mandan mensajes y del que se aceptan: nunca `'*'`. */
export function origenDe(url: string): string {
  return new URL(url).origin
}

/** Los mensajes de draw.io que la pantalla usa. El resto (`load`, `configure`…) se ignora. */
export type MensajeDrawio =
  | { event: 'init' }
  | { event: 'autosave'; xml: string }
  | { event: 'save'; xml: string; exit: boolean }
  | { event: 'export'; data: string; format: string }
  | { event: 'exit'; modified: boolean }

/**
 * Un mensaje del editor, o `null` si no es suyo o no se entiende. **`postMessage` es una frontera de confianza**: se
 * acepta solo lo que viene del origen de draw.io **y** de la ventana del iframe, y el contenido se trata como ajeno.
 */
export function leerMensaje(
  evento: { origin: string; source: unknown; data: unknown },
  origenEsperado: string,
  ventanaEsperada: unknown,
): MensajeDrawio | null {
  if (evento.origin !== origenEsperado || !ventanaEsperada || evento.source !== ventanaEsperada) return null
  if (typeof evento.data !== 'string') return null
  let m: unknown
  try {
    m = JSON.parse(evento.data)
  } catch {
    return null
  }
  if (!m || typeof m !== 'object') return null
  const o = m as Record<string, unknown>
  switch (o.event) {
    case 'init':
      return { event: 'init' }
    case 'autosave':
      return typeof o.xml === 'string' ? { event: 'autosave', xml: o.xml } : null
    case 'save':
      return typeof o.xml === 'string' ? { event: 'save', xml: o.xml, exit: o.exit === true } : null
    case 'export':
      return typeof o.data === 'string' && typeof o.format === 'string'
        ? { event: 'export', data: o.data, format: o.format }
        : null
    case 'exit':
      return { event: 'exit', modified: o.modified === true }
    default:
      return null
  }
}

const PREFIJO_PNG = 'data:image/png;base64,'

/** Si lo que devolvió el editor es un PNG en data URL. */
export function esDataUrlPng(dataUrl: string): boolean {
  return dataUrl.startsWith(PREFIJO_PNG)
}

/**
 * Los bytes del PNG como `Blob`, **sin tope de tamaño**: para bajarlo con un enlace `blob:` cuando la subida falla.
 * Un data URL en el `href` no sirve de respaldo: Chromium no abre URLs de más de 2 MB, y un diagrama grande se perdía
 * justo en el caso en que hacía falta (revisión de código, 2026-10-06).
 */
export function blobDesdeDataUrl(dataUrl: string): Blob {
  if (!esDataUrlPng(dataUrl)) throw new Error('El editor no devolvió una imagen PNG.')
  const binario = atob(dataUrl.slice(PREFIJO_PNG.length))
  const bytes = new Uint8Array(binario.length)
  for (let i = 0; i < binario.length; i++) bytes[i] = binario.charCodeAt(i)
  return new Blob([bytes], { type: 'image/png' })
}

/**
 * El PNG exportado, listo para subir. Falla con un mensaje para la persona si no es un PNG o pasa del tope de las
 * evidencias: lo que llega del iframe no se sube sin mirarlo.
 */
export function archivoDesdeDataUrl(dataUrl: string, nombre: string, maximoBytes: number): File {
  const blob = blobDesdeDataUrl(dataUrl)
  if (blob.size > maximoBytes) throw new Error('El flujograma pesa más de 25 MB: simplifícalo y vuelve a guardar.')
  return new File([blob], nombre, { type: 'image/png' })
}

const FIRMA_PNG = [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]
const BLOQUES_DE_TEXTO = new Set(['tEXt', 'zTXt', 'iTXt'])

/**
 * Si el PNG lleva un diagrama de draw.io adentro: un bloque de texto con la clave `mxfile`. Solo esos se pueden volver a
 * abrir en el editor: cualquier otro PNG se abriría en blanco.
 *
 * Recorre los encabezados de los bloques (8 bytes cada uno: largo y tipo) y salta su contenido, sin copiar nada: basta
 * con el comienzo del archivo (`LECTURA_CABECERA_PNG`). Antes armaba una cadena de hasta 4 MB letra por letra.
 */
export function esPngDeDrawio(bytes: Uint8Array): boolean {
  if (bytes.length < 8 || FIRMA_PNG.some((b, i) => bytes[i] !== b)) return false
  const vista = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength)
  let i = 8
  while (i + 8 <= bytes.length) {
    const largo = vista.getUint32(i)
    const tipo = String.fromCharCode(bytes[i + 4]!, bytes[i + 5]!, bytes[i + 6]!, bytes[i + 7]!)
    if (tipo === 'IEND') return false
    if (BLOQUES_DE_TEXTO.has(tipo)) {
      let clave = ''
      // La clave de un bloque de texto termina en un byte nulo y tiene a lo sumo 79 caracteres.
      for (let j = i + 8; j < Math.min(i + 8 + 80, bytes.length) && bytes[j] !== 0; j++) {
        clave += String.fromCharCode(bytes[j]!)
      }
      if (clave === 'mxfile') return true
    }
    i += 12 + largo
  }
  return false
}

/** «flujograma-cuentas-por-cobrar.drawio.png»: `.drawio.png` es como draw.io reconoce un PNG que se puede editar. */
export function nombreDeFlujograma(ciclo: string): string {
  const base = nombreComparable(ciclo).replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '')
  return `flujograma-${base || 'ciclo'}.drawio.png`
}

/** Un Blob como data URL, para mandárselo al editor. */
export function blobADataUrl(blob: Blob): Promise<string> {
  return new Promise((resolver, rechazar) => {
    const lector = new FileReader()
    lector.onload = () => resolver(String(lector.result))
    lector.onerror = () => rechazar(lector.error ?? new Error('No se pudo leer el archivo.'))
    lector.readAsDataURL(blob)
  })
}

/** Los bytes de un Blob, con `FileReader` (igual en el navegador y en las pruebas, donde `Blob.arrayBuffer` falta). */
export function blobABytes(blob: Blob): Promise<Uint8Array> {
  return new Promise((resolver, rechazar) => {
    const lector = new FileReader()
    lector.onload = () => resolver(new Uint8Array(lector.result as ArrayBuffer))
    lector.onerror = () => rechazar(lector.error ?? new Error('No se pudo leer el archivo.'))
    lector.readAsArrayBuffer(blob)
  })
}
