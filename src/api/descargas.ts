import { AxiosError } from 'axios'
import { http, TIMEOUT_ARCHIVOS_MS } from '@/api/http'

/**
 * Descarga un archivo desde un endpoint que exige el header Authorization.
 *
 * No se puede usar `<a href>` directo porque el navegador no manda el header
 * en un link simple (ver CLAUDE.md). Hay que traer la respuesta como Blob y
 * disparar la descarga con un link invisible.
 *
 * Aplica a: evidencias, documentos del diccionario y el borrador del MPA (.docx).
 */
export async function descargarArchivo(url: string, nombrePorDefecto = 'archivo'): Promise<void> {
  // Timeout largo: un archivo de 25 MB en una conexión lenta no baja en los 30
  // segundos del tope general, y cortarlo a la mitad sería peor que esperar.
  const respuesta = await http
    .get(url, {
      responseType: 'blob',
      timeout: TIMEOUT_ARCHIVOS_MS,
      // El cliente pide `application/json` por defecto, y un archivo no lo es: un endpoint que declara su tipo lo
      // rechazaba (pasó con el .txt de observaciones del muestreo, 2026-09-30). Para descargar, cualquier tipo sirve.
      headers: { Accept: '*/*' },
    })
    .catch(async (e: unknown) => {
      throw await conProblemaLeido(e)
    })
  const blob = respuesta.data as Blob

  const nombre = conExtension(
    nombreDesdeContentDisposition(respuesta.headers['content-disposition']) ?? nombrePorDefecto,
    blob.type || String(respuesta.headers['content-type'] ?? ''),
  )

  const blobUrl = URL.createObjectURL(blob)
  const link = document.createElement('a')
  link.href = blobUrl
  link.download = nombre
  document.body.appendChild(link)
  link.click()

  // La liberación se difiere en vez de hacerse justo después del `click()`:
  // el navegador arranca la descarga de forma asíncrona y revocar el object URL
  // en el mismo tick puede cortarla en algunos navegadores. No se llegó a
  // reproducir el corte, pero esperar un instante no cuesta nada y evita el
  // riesgo. Sin `revokeObjectURL` el blob quedaría retenido en memoria hasta
  // recargar la página.
  setTimeout(() => {
    link.remove()
    URL.revokeObjectURL(blobUrl)
  }, 1000)
}

/**
 * El archivo como Blob, **sin descargarlo** (B4b, 2026-10-06): para abrir en el editor de draw.io un flujograma ya
 * subido. Mismo header, timeout y lectura de errores que `descargarArchivo`.
 */
export async function traerArchivo(url: string): Promise<Blob> {
  const respuesta = await http
    .get(url, { responseType: 'blob', timeout: TIMEOUT_ARCHIVOS_MS, headers: { Accept: '*/*' } })
    .catch(async (e: unknown) => {
      throw await conProblemaLeido(e)
    })
  return respuesta.data as Blob
}

/**
 * Extensión que le corresponde a cada tipo que el backend puede devolver:
 * la whitelist de evidencias y del diccionario, más el `.docx` del borrador
 * del MPA.
 */
const EXTENSION_POR_MIME: Record<string, string> = {
  'application/pdf': '.pdf',
  'image/png': '.png',
  'image/jpeg': '.jpg',
  'application/msword': '.doc',
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document': '.docx',
  'application/vnd.ms-excel': '.xls',
  'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet': '.xlsx',
}

/**
 * Completa la extensión cuando el nombre viene sin ella.
 *
 * Hace falta por los documentos del diccionario **anteriores a la migración V14**
 * del backend: esos registros no guardaron el nombre del archivo original, así
 * que su `Content-Disposition` sale con el nombre del registro a secas
 * (`filename="Plantilla de MPA"`) y el archivo bajaría sin extensión, con lo
 * cual Windows no sabe con qué abrirlo. Verificado el 2026-09-08: los subidos
 * después de la migración ya vienen con extensión, los de antes no.
 *
 * En evidencias y en el borrador del MPA el nombre siempre la trajo, así que
 * ahí esto no hace nada.
 *
 * Solo agrega, nunca corrige: si el nombre ya termina en algo que parece una
 * extensión se respeta tal cual, aunque no coincida con el tipo real.
 */
function conExtension(nombre: string, tipoMime: string): string {
  if (/\.[A-Za-z0-9]{1,5}$/.test(nombre)) return nombre
  // El header puede venir con parámetros ("application/pdf;charset=UTF-8").
  const extension = EXTENSION_POR_MIME[(tipoMime.split(';')[0] ?? '').trim().toLowerCase()]
  return extension ? nombre + extension : nombre
}

function nombreDesdeContentDisposition(header: unknown): string | null {
  if (typeof header !== 'string') return null
  const utf8 = /filename\*=UTF-8''([^;]+)/i.exec(header)
  if (utf8?.[1]) return decodeURIComponent(utf8[1])
  const simple = /filename="?([^";]+)"?/i.exec(header)
  return simple?.[1] ?? null
}

/**
 * Con `responseType: 'blob'`, axios entrega **también el error** como Blob, así que el `ProblemDetail` del servidor
 * llegaba sin leer y el aviso decía un genérico "Error" en vez del motivo ("Sin sorteo", "Evidencia no encontrada"…).
 * Si el Blob es JSON, se lee y se deja en su lugar, como en cualquier otra petición.
 */
async function conProblemaLeido(error: unknown): Promise<unknown> {
  const datos = error instanceof AxiosError ? error.response?.data : undefined
  if (!(datos instanceof Blob) || !/json/i.test(datos.type)) return error
  try {
    ;(error as AxiosError).response!.data = JSON.parse(await datos.text())
  } catch {
    // Si no se puede leer, queda como estaba: el aviso genérico sigue siendo mejor que ninguno.
  }
  return error
}

