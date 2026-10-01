import type { HojaExcel } from '@/api/muestreo'
import type { FilaPreview } from '@/lib/muestreo'

/**
 * La carga de un Excel de población **a medio hacer**, por muestreo (pedido del autor, 2026-09-30).
 *
 * Hasta acá, elegir el archivo y mapear las columnas, y después cambiar a otro muestreo (o a otro paso, o a otra
 * sub-fase) borraba todo sin avisar: el paso de población se desmonta y lo que no se importó vivía solo en él.
 *
 * Se guarda **el borrador**, no se importa solo. Importar reemplaza la población, las partidas específicas y el sorteo
 * de ese muestreo: hacerlo sin que la persona lo pida, al cambiar de pestaña, podía borrar un trabajo terminado por un
 * mapeo a medio elegir. Así, al volver, la carga está como se dejó y se importa con el botón de siempre.
 *
 * Vive en memoria mientras la página esté abierta (un `File` no se puede guardar en el almacenamiento del navegador) y
 * se vacía al cerrar sesión, igual que la caché de consultas: es contenido del proyecto de quien lo cargó.
 */
export interface BorradorPoblacion {
  archivo: File
  filas: FilaPreview[]
  hojas: HojaExcel[]
  hoja: number | null
  hastaFila: number
  totalFilas: number
  mapeo: {
    filaCabecera: number | null
    colNumeroFila: number | null
    colCodigo: number | null
    colCliente: number | null
    colSaldo: number | null
  }
  nombrePoblacion: string
}

const borradores = new Map<number, BorradorPoblacion>()

export function guardarBorradorPoblacion(muestreoId: number, borrador: BorradorPoblacion): void {
  borradores.set(muestreoId, borrador)
}

export function leerBorradorPoblacion(muestreoId: number): BorradorPoblacion | undefined {
  return borradores.get(muestreoId)
}

export function descartarBorradorPoblacion(muestreoId: number): void {
  borradores.delete(muestreoId)
}

/** Al cerrar o iniciar sesión: lo que cargó una persona no queda para la siguiente. */
export function limpiarBorradoresPoblacion(): void {
  borradores.clear()
}
