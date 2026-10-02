/**
 * Reglas puras del muestreo (4.2), sin red ni componentes.
 *
 * Desde el 2026-09-30 (backend V39) el muestreo es **aleatorio simple de registros** con semilla,
 * como el de IDEA: se retiró todo lo del muestreo por unidad monetaria (la materialidad sugerida en
 * cascada, la tabla de factores de confiabilidad, las bandas de la cátedra).
 */

import type { EtiquetasPoblacion, ValorCelda } from '@/api/muestreo'
import { formatearMonto, LOCALE_NUMEROS } from '@/lib/formato'

/** Una fila cruda de la vista previa del Excel. */
export interface FilaPreview {
  numeroFilaExcel: number
  celdas: string[]
}

/**
 * Qué columna del Excel es cada campo. Las cuatro son opcionales, **también el saldo**: el muestreo
 * es de registros, no monetario, y no todos los registros tienen saldo. `null` = no se manda.
 */
export interface MapeoColumnas {
  colNumeroFila: number | null
  colCodigo: number | null
  colCliente: number | null
  colSaldo: number | null
}

/** Valor del desplegable para "el Excel no trae esta columna". */
export const SIN_COLUMNA = -1

export function columnaParaApi(valor: number): number | null {
  return valor === SIN_COLUMNA ? null : valor
}

/** Los datos empiezan en la fila siguiente a la cabecera; el backend recibe el número 1-based tal cual. */
export function filaHeaderDesdeCabecera(numeroFilaExcelCabecera: number): number {
  return numeroFilaExcelCabecera
}

export function totalColumnas(filas: FilaPreview[]): number {
  return filas.reduce((max, f) => Math.max(max, f.celdas.length), 0)
}

/** "C · Saldo": la letra de Excel y, si hay cabecera, su título. */
export function etiquetaColumna(indice: number, cabecera?: FilaPreview): string {
  const letra = letraColumna(indice)
  const titulo = cabecera?.celdas[indice]?.trim()
  return titulo ? `${letra} · ${titulo}` : letra
}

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
 * Por qué no se puede importar con este mapeo, o `null`. Cada desplegable tiene que tener una
 * elección (aunque sea "no tiene"), al menos una columna tiene que ser real, y dos campos no pueden
 * apuntar a la misma columna.
 */
export function motivoMapeoInvalido(mapeo: { [K in keyof MapeoColumnas]?: number | null }): string | null {
  const campos = ['colNumeroFila', 'colCodigo', 'colCliente', 'colSaldo'] as const
  const valores = campos.map((c) => mapeo[c])
  if (valores.some((v) => v == null)) return 'Indica qué columna corresponde a cada campo.'
  const columnas = valores.filter((v) => v !== SIN_COLUMNA)
  if (!columnas.length) return 'Elige al menos una columna: número, código, cliente o saldo.'
  if (new Set(columnas).size !== columnas.length) {
    return 'Cada campo tiene que apuntar a una columna distinta.'
  }
  return null
}

/** La mayor semilla que se genera: cabe en un entero de 32 bits, fácil de anotar (la misma que el backend). */
export const SEMILLA_MAXIMA = 2_147_483_647

/**
 * Una semilla al azar entre 1 y `SEMILLA_MAXIMA`, para el botón "Generar". Con `crypto` y no con
 * `Math.random`: no hace falta que sea secreta, pero sí que dos personas no saquen la misma.
 */
export function nuevaSemilla(): number {
  const valores = new Uint32Array(1)
  crypto.getRandomValues(valores)
  return (valores[0]! % SEMILLA_MAXIMA) + 1
}

/**
 * Cuántos registros pueden salir con estos parámetros, para decirlo antes de sortear: los del rango,
 * menos las partidas específicas que caen en él. El backend manda el número exacto
 * (`registrosElegibles`) con los datos **guardados**; esto sirve para lo que está en pantalla.
 */
export function registrosDelRango(total: number, desde: number | null, hasta: number | null): number {
  const d = desde ?? 1
  const h = Math.min(hasta ?? total, total)
  return Math.max(0, h - d + 1)
}

// --- Columnas de la población (2026-10-01, V42) -----------------------------------------------------

/**
 * Una columna de la tabla de población o de la muestra. Con una población importada desde V42 son las del propio
 * Excel, con sus nombres («Artículo», «Valor total»); con una anterior, las cuatro de siempre.
 */
export interface ColumnaPoblacion {
  clave: string
  titulo: string
  esImporte: boolean
  /** El valor de esta columna en un registro. */
  valor: (registro: RegistroConDatos) => ValorCelda
}

/** Lo que tienen en común un registro de la población y uno de la muestra. */
export interface RegistroConDatos {
  datos: ValorCelda[] | null
  codigo: string | null
  cliente: string | null
  saldo: number | null
  numeroFila?: number | null
  numeroRegistro?: number | null
}

export function columnasDeLaPoblacion(
  columnas: string[] | null | undefined,
  etiquetas: EtiquetasPoblacion | null | undefined,
): ColumnaPoblacion[] {
  if (!columnas) {
    return [
      { clave: 'numero', titulo: 'N°', esImporte: false, valor: (r) => r.numeroFila ?? r.numeroRegistro ?? null },
      { clave: 'codigo', titulo: 'Código', esImporte: false, valor: (r) => r.codigo },
      { clave: 'cliente', titulo: 'Cliente', esImporte: false, valor: (r) => r.cliente },
      { clave: 'saldo', titulo: 'Saldo', esImporte: true, valor: (r) => r.saldo },
    ]
  }
  return columnas.map((titulo, i) => ({
    clave: `c${i}`,
    titulo,
    esImporte: etiquetas?.indiceImporte === i,
    valor: (r) => r.datos?.[i] ?? null,
  }))
}

/**
 * Cómo se muestra un valor: el importe como monto (1.234,56); otro número entero, tal cual —un NIT o un código no
 * llevan separador de miles—; uno con decimales, con coma decimal; el texto, como vino.
 */
export function formatearCelda(valor: ValorCelda, esImporte: boolean): string {
  // Un importe vacío se marca: es un dato que falta, no un cero.
  if (valor == null || valor === '') return esImporte ? '—' : ''
  if (typeof valor === 'string') return valor
  if (esImporte) return formatearMonto(valor)
  if (Number.isInteger(valor)) return String(valor)
  return valor.toLocaleString(LOCALE_NUMEROS, { maximumFractionDigits: 6, useGrouping: false })
}
