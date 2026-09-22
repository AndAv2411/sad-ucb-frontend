/**
 * Los objetivos específicos de 2.1 como lista (2026-09-22).
 *
 * En la base siguen siendo **un solo texto**, un objetivo por línea: el
 * formulario los edita como lista y los une al guardar. No hay tabla propia
 * porque nada del sistema consulta un objetivo por separado (ver
 * `ObjetivosEspecificos.java` en el backend, que tiene la misma regla para
 * imprimirlos numerados en el borrador del MPA).
 *
 * Los datos anteriores a la lista se escribieron a mano, a veces numerados
 * ("1. Verificar…"). La numeración ahora la pone la pantalla, así que al partir
 * se quita la que venga escrita — **solo si la sigue un espacio**: así
 * "1.5 % de materialidad" conserva su número.
 */

const MARCA_INICIAL = /^(?:\d{1,3}[.)-]|[-•*·–])\s+/

/** Un objetivo por línea no vacía, sin la numeración escrita a mano. */
export function partirObjetivos(texto: string | null | undefined): string[] {
  if (!texto) return []
  return texto
    .split(/\r?\n/)
    .map((linea) => linea.trim().replace(MARCA_INICIAL, '').trim())
    .filter((linea) => linea.length > 0)
}

/**
 * El texto que se guarda: los objetivos no vacíos, uno por línea. Un objetivo
 * pegado con saltos de línea adentro se aplana a una línea, porque si no se
 * partiría en varios al volver a cargar.
 */
export function unirObjetivos(objetivos: readonly string[]): string {
  return objetivos
    .map((o) => o.replace(/\s*\r?\n\s*/g, ' ').trim())
    .filter((o) => o.length > 0)
    .join('\n')
}
