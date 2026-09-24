import type { MaterialidadEspecifica } from '@/api/materialidad'
import type { NivelRiesgo } from '@/types/domain'

/**
 * Mapeo de columnas del Excel de población (sub-fase 4.2, paso A).
 *
 * Los Excel reales no tienen un formato fijo: la cabecera puede estar en
 * cualquier fila y las columnas en cualquier orden. Por eso el backend pide una
 * vista previa cruda y luego el usuario indica qué es cada cosa.
 *
 * ⚠️ **Dos convenciones de índice conviviendo.** Es lo que este módulo existe
 * para aislar, porque equivocarse no da ningún error: importa datos corridos.
 *
 * - `FilaPreviewDto.numeroFilaExcel` es **base 1** (la primera fila es la 1),
 *   igual que lo que se ve en Excel.
 * - `celdas` es un arreglo **base 0**, así que `colCodigo` y compañía son
 *   índices dentro de ese arreglo.
 * - `filaHeader` **no es la fila de cabecera**: el parser recorre
 *   `for (i = filaHeader; i <= ultima; i++)`, o sea que es el índice —base 0—
 *   de la **primera fila de datos**. Como `numeroFilaExcel = índice + 1`, el
 *   valor correcto coincide con el `numeroFilaExcel` de la cabecera. Es una
 *   coincidencia aritmética, no una equivalencia conceptual: por eso se calcula
 *   con una función y no se pasa el número a mano.
 */

/** Una fila cruda tal como la devuelve la vista previa del backend. */
export interface FilaPreview {
  numeroFilaExcel: number
  celdas: string[]
}

/**
 * Qué columna corresponde a cada campo. Índices base 0 dentro de `celdas`.
 *
 * `null` en número de registro, código o cliente = el Excel no trae esa columna
 * (2026-09-22). Sin número de registro, el backend usa el de la fila del Excel.
 * El saldo nunca es opcional: sin saldo no hay muestreo monetario.
 */
export interface MapeoColumnas {
  colNumeroFila: number | null
  colCodigo: number | null
  colCliente: number | null
  colSaldo: number
}

/**
 * Valor del desplegable para "no tiene" / "numerar automáticamente". No puede
 * ser `null`, que es lo que deja un `Select` **sin elegir**: hay que distinguir
 * "todavía no lo dijo" de "dijo que no hay".
 */
export const SIN_COLUMNA = -1

/** Pasa el valor del desplegable a lo que espera la API: `SIN_COLUMNA` → `null`. */
export function columnaParaApi(valor: number): number | null {
  return valor === SIN_COLUMNA ? null : valor
}

/**
 * Convierte "la cabecera está en la fila N de Excel" en el `filaHeader` que
 * espera el backend. Ver la nota de arriba: sale el mismo número, pero pasar
 * por acá deja escrito por qué.
 */
export function filaHeaderDesdeCabecera(numeroFilaExcelCabecera: number): number {
  return numeroFilaExcelCabecera
}

/** Índice de la primera fila de datos dentro del arreglo de la vista previa. */
export function indiceEnPreview(filas: FilaPreview[], numeroFilaExcel: number): number {
  return filas.findIndex((f) => f.numeroFilaExcel === numeroFilaExcel)
}

/**
 * Cuántas columnas tiene la hoja, según la fila más ancha de la vista previa.
 *
 * Se toma el máximo y no la primera fila: en los Excel reales la cabecera suele
 * ser más corta que los datos (celdas combinadas, columnas sin título), y usar
 * la primera dejaría columnas fuera del selector.
 */
export function totalColumnas(filas: FilaPreview[]): number {
  return filas.reduce((max, f) => Math.max(max, f.celdas.length), 0)
}

/**
 * Nombre a mostrar para una columna en los desplegables: la etiqueta de Excel
 * (A, B, C…) más el texto de la cabecera cuando lo hay.
 */
export function etiquetaColumna(indice: number, cabecera?: FilaPreview): string {
  const letra = letraColumna(indice)
  const titulo = cabecera?.celdas[indice]?.trim()
  return titulo ? `${letra} · ${titulo}` : letra
}

/** 0 → "A", 25 → "Z", 26 → "AA". Igual que Excel. */
export function letraColumna(indice: number): string {
  let n = indice
  let salida = ''
  do {
    salida = String.fromCharCode(65 + (n % 26)) + salida
    n = Math.floor(n / 26) - 1
  } while (n >= 0)
  return salida
}

/**
 * ¿El mapeo está completo y sin repeticiones? Devuelve el motivo, o `null`.
 *
 * Repetir una columna se rechaza acá porque el backend **no lo valida**:
 * importaría el mismo dato en dos campos sin quejarse, y el error solo se vería
 * al mirar la población ya cargada.
 */
export function motivoMapeoInvalido(
  // Acepta `null` además de `undefined`: los `Select` sin elegir dejan `null`,
  // y un `Partial<>` a secas solo cubriría el segundo.
  mapeo: { [K in keyof MapeoColumnas]?: number | null },
): string | null {
  const campos = ['colNumeroFila', 'colCodigo', 'colCliente', 'colSaldo'] as const
  const valores = campos.map((c) => mapeo[c])
  if (valores.some((v) => v == null)) return 'Indica qué columna corresponde a cada campo.'
  if (mapeo.colSaldo === SIN_COLUMNA) return 'El saldo es obligatorio: sin él no hay muestreo.'
  // "(no tiene)" puede repetirse: lo que no puede es que dos campos lean la misma columna.
  const columnas = valores.filter((v) => v !== SIN_COLUMNA)
  if (new Set(columnas).size !== columnas.length) {
    return 'Cada campo tiene que apuntar a una columna distinta.'
  }
  return null
}

/**
 * De dónde salió la materialidad de ejecución sugerida, para poder decirlo en pantalla. Que el auditor vea
 * **cuál** de las tres se le ofreció es la mitad del valor: un monto suelto no se puede confirmar ni
 * discutir.
 */
export interface MaterialidadSugerida {
  monto: number
  origen: 'ESPECIFICA' | 'DESEMPENO' | 'GLOBAL'
  /** El nombre de la cuenta, solo cuando el origen es una materialidad específica. */
  cuenta?: string
}

/** Deja un nombre de cuenta comparable: sin acentos, sin puntuación, en minúsculas. */
function normalizarCuenta(texto: string): string {
  return texto
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, ' ')
    .trim()
}

/** El monto redondeado si el auditor lo redondeó, y si no el calculado. Igual que en 4.1. */
function conRedondeo(redondeado: number | null, calculado: number | null): number | null {
  const v = redondeado ?? calculado
  return v != null && v > 0 ? v : null
}

/**
 * La materialidad específica de la cuenta que se está examinando, si la hay.
 *
 * Se busca por nombre —normalizado, para que "Activo fijo" encuentre a "ACTIVO FIJO"—. Si no se escribió
 * ninguna cuenta pero 4.1 tiene **una sola** materialidad específica, se toma esa: con una sola no hay
 * ambigüedad posible. Con varias y sin nombre no se elige ninguna, porque elegir por el auditor es
 * justamente lo que no hay que hacer.
 */
function especificaDeLaCuenta(
  especificas: readonly MaterialidadEspecifica[],
  cuentaExaminada: string | null | undefined,
): MaterialidadEspecifica | null {
  const utiles = especificas.filter((e) => e.materialidad != null && e.materialidad > 0)
  if (!utiles.length) return null
  const buscada = normalizarCuenta(cuentaExaminada ?? '')
  if (buscada) {
    const exacta = utiles.find((e) => normalizarCuenta(e.cuenta) === buscada)
    if (exacta) return exacta
  }
  return utiles.length === 1 ? utiles[0]! : null
}

/**
 * La materialidad de ejecución que se sugiere en 4.2, y de dónde sale.
 *
 * El orden es **específica de la cuenta → de desempeño → global** (2026-09-23), y es el de los papeles de
 * la cátedra: el error tolerable de una cuenta concreta es su materialidad específica, y solo si no hay
 * una se recurre a las de arriba. Antes se sugería siempre la global, que venía del caso BEBA; el caso
 * MACOFI usa la de desempeño, y con la específica ya calculada en 4.1 quedaba sin alimentar nada.
 *
 * En cada escalón se usa el monto **redondeado si el auditor lo redondeó**, y si no el calculado — la
 * misma regla que ya rige dentro de 4.1, porque BEBA no redondea y MACOFI sí.
 *
 * Solo se sugiere si todavía no hay una **guardada**: lo que el auditor ya confirmó no se pisa. Y solo si
 * es positiva, porque el backend exige `materialidadEjecucion > 0`; una 4.1 vacía no sugiere nada en vez
 * de sugerir un valor que después se rechazaría.
 */
export function materialidadEjecucionSugerida(
  guardada: number | null | undefined,
  materialidad41: MaterialidadDe41 | null | undefined,
  cuentaExaminada?: string | null,
): MaterialidadSugerida | null {
  if (guardada != null || materialidad41 == null) return null

  const especifica = especificaDeLaCuenta(materialidad41.materialidadesEspecificas ?? [], cuentaExaminada)
  if (especifica) {
    return { monto: especifica.materialidad!, origen: 'ESPECIFICA', cuenta: especifica.cuenta }
  }

  const desempeno = conRedondeo(
    materialidad41.valorDesempenoRedondeado,
    materialidad41.valorDesempenoCalculado,
  )
  if (desempeno != null) return { monto: desempeno, origen: 'DESEMPENO' }

  const global = conRedondeo(materialidad41.valorRedondeado, materialidad41.valorCalculado)
  return global == null ? null : { monto: global, origen: 'GLOBAL' }
}

/** Lo que 4.2 necesita saber de la materialidad de 4.1. */
export interface MaterialidadDe41 {
  valorCalculado: number | null
  valorRedondeado: number | null
  valorDesempenoCalculado: number | null
  valorDesempenoRedondeado: number | null
  materialidadesEspecificas: MaterialidadEspecifica[]
}

// --- Rúbricas del muestreo: las dos tablas del papel -------------------------------------------
//
// Son **las tablas de la hoja MUESTREO del caso de la cátedra, tal como están ahí**. Datos de
// referencia, no un cálculo: el factor que se ve en la pantalla lo manda el backend. Existen para
// contestar la pregunta con la que empezó este módulo — "si el factor de confianza con 3 es 95 %,
// ¿cómo se hallan esos valores?".
//
// Hubo una versión anterior con una tabla de seis combinaciones derivada de nuestro modelo. Se quitó a
// pedido del usuario: la había armado yo, no estaba en su material, y el panel quedaba confuso.

/** Una fila de la tabla de factores: nivel de confianza y su factor. */
export interface FilaFactor {
  /** En fracción: 0,95 es 95 %. */
  confianza: number
  factor: number
}

/**
 * La tabla de factores del papel, de 50 % a 99 %.
 *
 * Es la misma función que usa el backend —{@code -ln(1 - confianza)}— y por eso los valores coinciden:
 * 95 % da 3,00; 90 %, 2,31; 99 %, 4,61.
 *
 * **Falta a propósito la fila del 98 %.** El papel dice 3,7 ahí, pero la fórmula da 3,91, y el sistema
 * calcularía 3,92: es el único valor de las doce filas que no encaja, y parece un error de tipeo en su
 * planilla. Mostrarlo obligaría a elegir entre contradecir su papel o contradecir al propio sistema.
 */
export const TABLA_FACTORES: readonly FilaFactor[] = [
  { confianza: 0.5, factor: 0.7 },
  { confianza: 0.55, factor: 0.8 },
  { confianza: 0.6, factor: 0.9 },
  { confianza: 0.65, factor: 1.1 },
  { confianza: 0.7, factor: 1.2 },
  { confianza: 0.75, factor: 1.4 },
  { confianza: 0.8, factor: 1.6 },
  { confianza: 0.85, factor: 1.9 },
  { confianza: 0.9, factor: 2.3 },
  { confianza: 0.95, factor: 3 },
  { confianza: 0.99, factor: 4.6 },
] as const

/**
 * La segunda tabla del papel: cuánta reducción del riesgo se requiere, con su nivel de confianza y su
 * factor. Se transcribe tal cual, con los tramos escritos como texto ("80 – 90 %"), porque así están.
 */
export interface BandaCatedra {
  riesgo: NivelRiesgo
  confianza: string
  factor: string
}

export const BANDAS_CATEDRA: readonly BandaCatedra[] = [
  { riesgo: 'ALTO', confianza: '95 %', factor: '3' },
  { riesgo: 'MODERADO', confianza: '80 – 90 %', factor: '1,6 – 2,3' },
  { riesgo: 'BAJO', confianza: '65 – 75 %', factor: '1,1 – 1,4' },
] as const
