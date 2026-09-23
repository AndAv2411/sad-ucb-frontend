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
 * ¿El factor de confianza escrito parece un factor? Devuelve el motivo, o `null` (2026-09-22).
 *
 * Misma regla que `FactorConfianza.java` del backend, para avisar mientras se
 * escribe y no recién al ejecutar: se toma el número del comienzo —con coma o
 * punto decimal, así "2,31 (90 %)" vale— y tiene que estar entre 1 y 10. Fuera
 * de eso es casi seguro el porcentaje (95 o 0,95) en vez del factor (3).
 *
 * Vacío no es un error acá: se puede guardar la configuración a medias.
 */
export function motivoFactorConfianza(texto: string): string | null {
  const limpio = texto.trim()
  if (!limpio) return null
  const m = /^(\d+(?:[.,]\d+)?)/.exec(limpio)
  if (!m) return 'Tiene que empezar con un número, por ejemplo 3 para un 95 % de confianza.'
  const factor = Number(m[1]!.replace(',', '.'))
  if (factor < 1 || factor > 10) {
    return 'Es el factor, no el porcentaje: para un 95 % de confianza es 3; para 90 %, 2,31; para 99 %, 4,61.'
  }
  return null
}

/**
 * La materialidad de ejecución que se sugiere en 4.2 (2026-09-22): la **materialidad global calculada**
 * de 4.1, sin redondear, que es la que usan los papeles de la cátedra (la práctica de BEBA toma
 * 1.965.925,82162852, con todos sus decimales, y no una cifra redondeada).
 *
 * Solo se sugiere si todavía no hay una **guardada**: lo que el auditor ya confirmó no se pisa. Y solo
 * si es positiva, porque el backend exige `materialidadEjecucion > 0`; una 4.1 vacía, o con base 0, no
 * sugiere nada en vez de sugerir un valor que después se rechazaría.
 */
export function materialidadEjecucionSugerida(
  guardada: number | null | undefined,
  globalCalculada: number | null | undefined,
): number | null {
  if (guardada != null) return null
  if (globalCalculada == null || !(globalCalculada > 0)) return null
  return globalCalculada
}
