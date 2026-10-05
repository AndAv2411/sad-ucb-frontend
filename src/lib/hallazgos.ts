import type { Hallazgo, HallazgoCampos } from '@/api/hallazgos'
import { CAMPOS_HALLAZGO } from '@/schemas/hallazgo'

/**
 * Cómo se presenta un hallazgo guardado (2026-10-02, pedido del autor: «tunear un poquito la forma en que se presentan
 * los hallazgos»). Reglas sin Vue, para la tarjeta de `PanelHallazgos`.
 */

/** Largo máximo del titular: una línea y algo, no el párrafo entero. */
const LARGO_TITULAR = 140

/**
 * El titular de la tarjeta: la primera línea de la **condición** (lo que se encontró), recortada. Si la condición está
 * vacía —el backend acepta cualquier combinación de los cinco—, la del primer atributo con contenido.
 */
export function titularDe(h: HallazgoCampos): string {
  const campo = CAMPOS_HALLAZGO.find((c) => h[c.clave]?.trim())
  const texto = (campo ? h[campo.clave] : '')?.trim().split('\n')[0]?.trim() ?? ''
  return texto.length > LARGO_TITULAR ? `${texto.slice(0, LARGO_TITULAR - 1).trimEnd()}…` : texto
}

/** Cuántos de los cinco atributos tienen contenido, y cuáles faltan (por su etiqueta). */
export function completitudDe(h: HallazgoCampos): { llenos: number; total: number; faltan: string[] } {
  const faltan = CAMPOS_HALLAZGO.filter((c) => !h[c.clave]?.trim()).map((c) => c.etiqueta)
  return { llenos: CAMPOS_HALLAZGO.length - faltan.length, total: CAMPOS_HALLAZGO.length, faltan }
}

/**
 * El número de cada hallazgo, por orden de creación (el id), para que no cambie según cómo se ordene la lista ni al
 * borrar o editar otro: «Hallazgo N° 2» sigue siendo el segundo que se registró de los que quedan.
 */
export function numerosDeHallazgo(hallazgos: Pick<Hallazgo, 'id'>[]): Map<number, number> {
  return new Map([...hallazgos].sort((a, b) => a.id - b.id).map((h, i) => [h.id, i + 1]))
}
