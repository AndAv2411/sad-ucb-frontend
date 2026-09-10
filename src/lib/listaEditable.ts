/**
 * Identidad estable para las filas de las listas que se editan **en memoria**.
 *
 * Las listas hijas de las sub-fases (competidores en 1.1, equipo del encargo en
 * 2.1, sucursales en 2.2) no tienen CRUD por fila: se editan enteras y se
 * mandan de una vez con un `PUT` que reemplaza la lista completa. Por eso sus
 * filas **no tienen `id` del servidor** mientras se editan, y hasta ahora se
 * usaba el índice del array como `:key`.
 *
 * Eso rompe dos cosas:
 *
 * 1. **Se ve mal hoy, sin animación de por medio.** Al borrar la fila 2 de 4,
 *    las claves de las siguientes se corren una posición, así que Vue no mueve
 *    los nodos: los reutiliza y les reescribe el contenido. El efecto es que
 *    los textos parecen saltar hacia arriba en vez de que desaparezca la fila
 *    que se borró.
 * 2. **Imposibilita animar la lista.** Con claves por índice, `<TransitionGroup>`
 *    creería que la que se fue es la última, y animaría la salida de la fila
 *    equivocada.
 *
 * La clave es local y efímera a propósito: identifica una fila **dentro de esta
 * sesión de edición**, no una entidad del dominio. No se manda al backend —los
 * esquemas de Zod arman el cuerpo campo por campo, así que se descarta sola— y
 * no sobrevive a un refetch, porque al resembrar el formulario las filas se
 * vuelven a crear.
 */

/** Contador de módulo: basta para ser único dentro de una carga de la página. */
let ultima = 0

export type ConClave<T> = T & { claveLocal: number }

/** Le da identidad a una fila nueva. */
export function conClave<T extends object>(fila: T): ConClave<T> {
  ultima += 1
  return { ...fila, claveLocal: ultima }
}

/** Lo mismo para una lista entera, al sembrar el formulario desde el servidor. */
export function conClaves<T extends object>(filas: readonly T[]): ConClave<T>[] {
  return filas.map((fila) => conClave(fila))
}
