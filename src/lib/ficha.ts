/**
 * Las fichas de texto de las fases 1 y 2 (1.1, 1.2 y 2.1), presentadas por apartados (2026-10-04, pedido del autor:
 * «que las pantallas que solo tienen campos de texto se vean más llamativas»; el Dr. Mendoza las había visto «muy
 * planas»). Cada campo es un apartado con su ícono y su estado, y un índice al costado dice cuántos están completos.
 *
 * Cada apartado está en uno de tres estados:
 *
 * - **Por completar**: no tiene nada escrito.
 * - **En redacción**: tiene algo escrito y nadie lo marcó como completo, o lo marcaron y **después cambió**.
 * - **Completo**: alguien lo marcó con el botón, y el contenido es el mismo que cuando lo marcó.
 *
 * Completo **lo decide una persona** (pedido del autor, 2026-10-04): deducirlo de que el campo tenga algo, o de que se
 * haya salido de él, dejaba un borrador como «Completo» y era fácil olvidarse de volver. La marca se guarda en el
 * backend (V46) con quién la puso y cuándo, y con la **huella** del contenido: si alguien lo cambia después, la marca
 * deja de valer sola, sin que nadie tenga que acordarse de quitarla. El sistema no juzga si lo escrito alcanza, y
 * ningún apartado es obligatorio para guardar ni para preparar.
 */

export type EstadoApartado = 'pendiente' | 'redactando' | 'completo'

/** Un apartado de la ficha, tal como lo muestra el índice. */
export interface ApartadoDeFicha {
  /** El `id` de la sección, para llegar a ella desde el índice. */
  id: string
  titulo: string
  /** Clases del ícono, `'pi pi-globe'`. */
  icono: string
  estado: EstadoApartado
  /** El `id` del control que toma el foco al elegir el apartado; si no hay, el primero que tenga la sección. */
  destino?: string
}

/** El `id` de la sección de un campo: `apartado-sectorEconomico`. */
export const idApartado = (campo: string) => `apartado-${campo}`

/** Un texto cuenta como escrito si tiene algo más que espacios. */
export function tieneTexto(valor: string | null | undefined): boolean {
  return (valor ?? '').trim() !== ''
}

/** Una lista cuenta como escrita si al menos una fila tiene el campo que la identifica. */
export function listaConTexto<T>(filas: readonly T[], campo: (fila: T) => string | null | undefined): boolean {
  return filas.some((f) => tieneTexto(campo(f)))
}

/**
 * El contenido de un apartado, normalizado para la huella: cada parte sin espacios en las puntas, y sin las vacías.
 * Así, agregar una fila en blanco o un espacio al final no cuenta como un cambio; cambiar una palabra, sí.
 */
export function contenidoDe(partes: readonly (string | null | undefined)[]): string {
  return partes
    .map((p) => (p ?? '').trim())
    .filter(Boolean)
    .join('\n')
}

/**
 * La huella de un contenido: FNV-1a de 32 bits, en hexadecimal (8 caracteres). No es criptográfica ni hace falta:
 * solo distingue «es el mismo texto que cuando se marcó» de «cambió». **Si se cambia este cálculo, todas las marcas
 * guardadas dejan de coincidir** y los apartados vuelven a «En redacción».
 */
export function huellaDe(contenido: string): string {
  let h = 0x811c9dc5
  for (let i = 0; i < contenido.length; i++) {
    h ^= contenido.charCodeAt(i)
    h = Math.imul(h, 0x01000193)
  }
  return (h >>> 0).toString(16).padStart(8, '0')
}

/** El estado de un apartado según tenga contenido y una marca que coincida con lo que hay escrito ahora. */
export function estadoApartado(
  conTexto: boolean,
  marca: { huella: string } | null | undefined,
  huellaActual: string,
): { estado: EstadoApartado; cambiado: boolean } {
  if (!conTexto) return { estado: 'pendiente', cambiado: false }
  if (marca && marca.huella === huellaActual) return { estado: 'completo', cambiado: false }
  return { estado: 'redactando', cambiado: !!marca }
}

/** El apartado al que pertenece un elemento (el que tomó o dejó el foco), o `null` si no está en ninguno. */
export function apartadoDe(elemento: EventTarget | null | undefined): string | null {
  return elemento instanceof Element ? (elemento.closest('.apartado-ficha')?.id ?? null) : null
}

/** Cuántos apartados están completos, de cuántos, y la proporción (0 a 1) para dibujar el avance. */
export function avanceDeFicha(apartados: readonly { estado: EstadoApartado }[]) {
  const total = apartados.length
  const hechos = apartados.filter((a) => a.estado === 'completo').length
  return { hechos, total, proporcion: total ? hechos / total : 0 }
}

/** «4 de 6 apartados completos», o «Los 3 apartados están completos» cuando están todos. */
export function textoDeAvance({ hechos, total }: { hechos: number; total: number }): string {
  if (total > 0 && hechos === total) return total === 1 ? 'El apartado está completo' : `Los ${total} apartados están completos`
  return `${hechos} de ${total} ${total === 1 ? 'apartado completo' : 'apartados completos'}`
}
