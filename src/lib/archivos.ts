import { formatearBytes } from '@/lib/formato'

/**
 * Cómo se presenta un archivo cargado (2026-10-02, pedido del autor: «mejorar el aspecto de todas las pantallas que
 * involucran subida y gestión de archivos»). Reglas sin Vue para `IconoArchivo`, `ArchivoItem` y `ZonaSubida`.
 */

/** La familia del archivo, que decide su ícono y su color. */
export type FamiliaArchivo = 'pdf' | 'word' | 'excel' | 'imagen' | 'otro'

export interface TipoArchivo {
  familia: FamiliaArchivo
  /** La extensión en mayúsculas, para la etiqueta del ícono: «PDF», «DOCX», «XLSX». */
  extension: string
  icono: string
  /** Para el lector de pantalla y el texto: «Documento PDF». */
  descripcion: string
}

const POR_EXTENSION: Record<string, Omit<TipoArchivo, 'extension'>> = {
  pdf: { familia: 'pdf', icono: 'pi pi-file-pdf', descripcion: 'Documento PDF' },
  doc: { familia: 'word', icono: 'pi pi-file-word', descripcion: 'Documento de Word' },
  docx: { familia: 'word', icono: 'pi pi-file-word', descripcion: 'Documento de Word' },
  xls: { familia: 'excel', icono: 'pi pi-file-excel', descripcion: 'Planilla de Excel' },
  xlsx: { familia: 'excel', icono: 'pi pi-file-excel', descripcion: 'Planilla de Excel' },
  xlsm: { familia: 'excel', icono: 'pi pi-file-excel', descripcion: 'Planilla de Excel' },
  csv: { familia: 'excel', icono: 'pi pi-file-excel', descripcion: 'Planilla CSV' },
  png: { familia: 'imagen', icono: 'pi pi-image', descripcion: 'Imagen' },
  jpg: { familia: 'imagen', icono: 'pi pi-image', descripcion: 'Imagen' },
  jpeg: { familia: 'imagen', icono: 'pi pi-image', descripcion: 'Imagen' },
}

/** Si el nombre no trae una extensión conocida, se mira el tipo MIME. */
const POR_MIME: Record<string, string> = {
  'application/pdf': 'pdf',
  'application/msword': 'doc',
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document': 'docx',
  'application/vnd.ms-excel': 'xls',
  'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet': 'xlsx',
  'text/csv': 'csv',
  'image/png': 'png',
  'image/jpeg': 'jpg',
}

/** De qué tipo es un archivo, por la extensión de su nombre o, si no, por su tipo MIME. */
export function tipoDeArchivo(nombre: string, mime?: string | null): TipoArchivo {
  const punto = nombre.lastIndexOf('.')
  const delNombre = punto > 0 ? nombre.slice(punto + 1).toLowerCase() : ''
  const extension = POR_EXTENSION[delNombre] ? delNombre : (POR_MIME[mime ?? ''] ?? '')
  const tipo = POR_EXTENSION[extension]
  if (!tipo) {
    return { familia: 'otro', extension: delNombre.slice(0, 4).toUpperCase(), icono: 'pi pi-file', descripcion: 'Archivo' }
  }
  return { ...tipo, extension: extension.toUpperCase() }
}

/** «3 archivos · 4,2 MB»: lo que hay en una lista. Vacía, «Sin archivos». */
export function resumenDeArchivos(archivos: { tamanoBytes: number }[]): string {
  if (!archivos.length) return 'Sin archivos'
  const total = archivos.reduce((s, a) => s + (Number.isFinite(a.tamanoBytes) ? a.tamanoBytes : 0), 0)
  return `${archivos.length} ${archivos.length === 1 ? 'archivo' : 'archivos'} · ${formatearBytes(total)}`
}

/** El primer archivo de lo que se soltó en una zona de subida; `null` si no se soltó ninguno (un texto, un enlace). */
export function archivoSoltado(datos: Pick<DataTransfer, 'files'> | null | undefined): File | null {
  return datos?.files?.[0] ?? null
}
