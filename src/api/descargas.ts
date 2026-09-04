import { http } from '@/api/http'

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
  const respuesta = await http.get(url, { responseType: 'blob' })

  const nombre =
    nombreDesdeContentDisposition(respuesta.headers['content-disposition']) ?? nombrePorDefecto

  const blobUrl = URL.createObjectURL(respuesta.data as Blob)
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

function nombreDesdeContentDisposition(header: unknown): string | null {
  if (typeof header !== 'string') return null
  const utf8 = /filename\*=UTF-8''([^;]+)/i.exec(header)
  if (utf8?.[1]) return decodeURIComponent(utf8[1])
  const simple = /filename="?([^";]+)"?/i.exec(header)
  return simple?.[1] ?? null
}
