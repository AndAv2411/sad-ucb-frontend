/**
 * Cálculo de materialidad (sub-fase 4.1).
 *
 * El backend es la autoridad: guarda `valorCalculado`,
 * `valorDesempenoCalculado` y el rango del criterio. Esto reproduce las mismas
 * fórmulas **solo para la vista previa**, de modo que el auditor vea el número
 * antes de confirmar su redondeo manual — que es lo que realmente se guarda.
 *
 * ⚠️ **Dos escalas distintas de porcentaje en el mismo formulario.** Es la
 * trampa de este contrato, y produce números mal sin dar ningún error:
 *
 * - `porcentajeSeleccionado` y `porcentajeDesempeno` son **fracciones**:
 *   `0.05` = 5 %.
 * - `rangoPieMin` y `rangoPieMax` son **puntos porcentuales**: `3.00` = 3 %,
 *   tal cual aparecen en el Excel de referencia.
 *
 * La UI muestra las tres cosas como porcentaje (el usuario escribe `5`), así
 * que la conversión tiene que pasar por acá y no repetirse suelta en el
 * componente.
 */

/** Lo que el usuario escribe (`5`) → lo que espera el backend (`0.05`). */
export function porcentajeAFraccion(porcentaje: number | null): number | null {
  return porcentaje == null ? null : redondearMonto(porcentaje / 100, 6)
}

/** Lo que devuelve el backend (`0.05`) → lo que se muestra (`5`). */
export function fraccionAPorcentaje(fraccion: number | null): number | null {
  return fraccion == null ? null : redondearMonto(fraccion * 100, 4)
}

/**
 * Redondeo a `decimales` posiciones.
 *
 * Los montos se calculan con números de JavaScript, que no representan `0.05`
 * de forma exacta: `12500000 * 0.05` puede dar `625000.0000000001`. Para una
 * vista previa alcanza con redondear — el valor que se persiste lo recalcula el
 * backend con `BigDecimal`.
 */
export function redondearMonto(valor: number, decimales = 2): number {
  const factor = 10 ** decimales
  return Math.round((valor + Number.EPSILON) * factor) / factor
}

/**
 * Materialidad = base × porcentaje (con el porcentaje **en fracción**).
 * Devuelve `null` si falta cualquiera de los dos: mostrar un 0 sugeriría que el
 * cálculo está hecho y da cero, que es distinto de no poder calcularlo.
 */
export function calcularMaterialidad(
  valorBase: number | null,
  fraccion: number | null,
): number | null {
  if (valorBase == null || fraccion == null) return null
  return redondearMonto(valorBase * fraccion)
}

/**
 * Extremo del rango del criterio, con el porcentaje **en puntos** — de ahí la
 * división entre 100 que el otro cálculo no lleva.
 */
export function calcularCriterio(valorBase: number | null, puntos: number | null): number | null {
  if (valorBase == null || puntos == null) return null
  return redondearMonto(valorBase * (puntos / 100))
}

/**
 * Diferencia entre lo calculado y lo que el auditor redondeó a mano, para
 * mostrarla junto al campo. No es un error: redondear es criterio profesional.
 * Lo que sí conviene es que la diferencia esté a la vista y no escondida.
 */
export function diferenciaRedondeo(
  calculado: number | null,
  redondeado: number | null,
): number | null {
  if (calculado == null || redondeado == null) return null
  return redondearMonto(redondeado - calculado)
}

const comoPorcentaje = (n: number) => `${n.toLocaleString('es-BO', { maximumFractionDigits: 2 })} %`

/**
 * ¿Un % elegido cae dentro del rango elegido para él? Devuelve el motivo, o `null`. Nació para el % seleccionado
 * y su rango PIE (2026-09-22) y se reutiliza para el % de desempeño y su rango (2026-09-23): `nombre` y
 * `rango` son los textos del mensaje.
 *
 * Los tres valores están **en unidades de pantalla**: el rango va en puntos porcentuales y el porcentaje
 * como porcentaje (5 = 5 %), así que se comparan tal cual. Es la misma regla del backend
 * (`MaterialidadService`), que compara con el porcentaje en fracción por 100.
 *
 * Los bordes cuentan como dentro: 5 % en un rango de 3 a 5 es válido. Sin los tres valores no hay nada
 * que comparar, y con el rango invertido tampoco: ese caso ya tiene su propio error y un segundo aviso
 * encima solo confundiría.
 */
export function motivoPorcentajeFueraDelRango(
  porcentaje: number | null | undefined,
  rangoMin: number | null | undefined,
  rangoMax: number | null | undefined,
  nombre = '% seleccionado',
  rango = 'rango PIE',
): string | null {
  if (porcentaje == null || rangoMin == null || rangoMax == null) return null
  if (rangoMax < rangoMin) return null
  if (porcentaje >= rangoMin && porcentaje <= rangoMax) return null
  return `El ${nombre} (${comoPorcentaje(porcentaje)}) tiene que estar dentro del ${rango} (${comoPorcentaje(rangoMin)} – ${comoPorcentaje(rangoMax)}).`
}

/** Los textos del % de desempeño y su rango, para que el esquema y el formulario digan lo mismo. */
export function motivoDesempenoFueraDeRango(
  porcentaje: number | null | undefined,
  rangoMin: number | null | undefined,
  rangoMax: number | null | undefined,
): string | null {
  return motivoPorcentajeFueraDelRango(porcentaje, rangoMin, rangoMax, '% de desempeño', 'rango de desempeño')
}

/**
 * En la materialidad de desempeño se **elige primero el rango** y después el % usado (ejemplo de la cátedra:
 * rango 70 %–80 %, % elegido 75 %). Con un % y el rango incompleto, devuelve el motivo.
 */
export const RANGO_DESEMPENO_PRIMERO = 'Elige el rango de desempeño antes de indicar el % usado.'

