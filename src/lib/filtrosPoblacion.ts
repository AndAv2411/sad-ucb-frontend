import type { FiltroColumna, ModoFiltro } from '@/api/muestreo'
import type { ColumnaPoblacion } from '@/lib/muestreo'
import { LOCALE_NUMEROS } from '@/lib/formato'

/**
 * Los filtros por columna de la población (2026-10-02, B6 del Dr. Mendoza: «filtrar y ordenar la población»). Los
 * aplica el backend; acá van las reglas de la pantalla: qué columnas se filtran, qué condiciones ofrece cada una y
 * cómo se lee un filtro en su etiqueta.
 */

/** Una columna que se puede filtrar: las de la tabla más el número de registro. */
export interface ColumnaFiltrable {
  clave: string
  titulo: string
  numerica: boolean
}

/** El tope del backend (`FiltrosDePoblacion.MAX_FILTROS`). */
export const MAX_FILTROS = 10

export interface OpcionModo {
  modo: ModoFiltro
  etiqueta: string
  /** Cómo se escribe en la etiqueta del filtro aplicado: «Valor total ≥ 10.000». */
  simbolo: string
}

/** Para las columnas de texto. Sin distinguir mayúsculas. */
export const MODOS_TEXTO: OpcionModo[] = [
  { modo: 'CONTIENE', etiqueta: 'contiene', simbolo: 'contiene' },
  { modo: 'EMPIEZA', etiqueta: 'empieza con', simbolo: 'empieza con' },
  { modo: 'IGUAL', etiqueta: 'es igual a', simbolo: '=' },
  { modo: 'NO_CONTIENE', etiqueta: 'no contiene', simbolo: 'no contiene' },
]

/** Para las numéricas. Primero las dos que arman un rango, que es lo que más se usa (un estrato de importes). */
export const MODOS_NUMERO: OpcionModo[] = [
  { modo: 'MAYOR_O_IGUAL', etiqueta: 'mayor o igual a (≥)', simbolo: '≥' },
  { modo: 'MENOR_O_IGUAL', etiqueta: 'menor o igual a (≤)', simbolo: '≤' },
  { modo: 'IGUAL', etiqueta: 'igual a (=)', simbolo: '=' },
  { modo: 'MAYOR', etiqueta: 'mayor que (>)', simbolo: '>' },
  { modo: 'MENOR', etiqueta: 'menor que (<)', simbolo: '<' },
]

export function modosDeFiltro(numerica: boolean): OpcionModo[] {
  return numerica ? MODOS_NUMERO : MODOS_TEXTO
}

/** Las columnas que se ofrecen para filtrar: el número de registro primero, después las de la tabla. */
export function columnasFiltrables(columnas: ColumnaPoblacion[]): ColumnaFiltrable[] {
  return [
    { clave: 'posicion', titulo: 'N° de registro', numerica: true },
    ...columnas.map((c) => ({ clave: c.clave, titulo: c.titulo, numerica: c.numerica })),
  ]
}

/** «Valor total ≥ 10.000» o «Descripción contiene "tornillo"»: la etiqueta de un filtro aplicado. */
export function textoDelFiltro(filtro: FiltroColumna, columnas: ColumnaFiltrable[]): string {
  const columna = columnas.find((c) => c.clave === filtro.columna)
  const titulo = columna?.titulo ?? filtro.columna
  const numerica = columna?.numerica ?? false
  const simbolo = modosDeFiltro(numerica).find((m) => m.modo === filtro.modo)?.simbolo ?? filtro.modo
  const numero = Number(filtro.valor)
  const valor =
    numerica && filtro.valor.trim() !== '' && Number.isFinite(numero)
      ? numero.toLocaleString(LOCALE_NUMEROS, { maximumFractionDigits: 6 })
      : `«${filtro.valor}»`
  return `${titulo} ${simbolo} ${valor}`
}

/** «Valor total, de mayor a menor»: la etiqueta del orden elegido. */
export function textoDelOrden(clave: string, direccion: 'ASC' | 'DESC', columnas: ColumnaFiltrable[]): string {
  const columna = columnas.find((c) => c.clave === clave)
  const sentido = columna?.numerica
    ? direccion === 'DESC'
      ? 'de mayor a menor'
      : 'de menor a mayor'
    : direccion === 'DESC'
      ? 'de la Z a la A'
      : 'de la A a la Z'
  return `${columna?.titulo ?? clave}, ${sentido}`
}
