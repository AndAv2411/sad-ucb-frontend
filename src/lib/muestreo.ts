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

/** Sin tildes ni mayúsculas, y sin los signos con que se abrevia el número («N°», «Nº», «Nro.», «#»). */
function normalizarTitulo(texto: string): string {
  return texto
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/[°º#.:()]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
}

/** Palabras que delatan cada campo en la cabecera. El número de registro tiene que ser el título entero. */
const PISTAS: Record<keyof MapeoColumnas, (t: string) => boolean> = {
  colSaldo: (t) => /\b(saldo|importe|monto|valor|total|precio)\b/.test(t),
  colNumeroFila: (t) => /^(n|no|nro|num|numero|item|reg|registro|correlativo)?$/.test(t),
  colCodigo: (t) => /\b(codigo|cod|factura|comprobante|documento|referencia|id)\b/.test(t),
  colCliente: (t) =>
    /\b(cliente|proveedor|descripcion|nombre|detalle|articulo|razon social|concepto|glosa|producto|deudor)\b/.test(t),
}

/**
 * Las columnas que parece tener el Excel según el texto de su cabecera. Solo es una sugerencia: la persona la confirma
 * o la corrige antes de importar. En el piloto (2026-10-23), con las cuatro columnas en «Elegir», dos de siete
 * participantes importaron y no llegaron a sortear. Cada columna va a un solo campo; el importe se busca primero y el
 * número de registro antes que el código, para que «N° de factura» quede como código y no como número.
 */
export function columnasProbables(cabecera?: FilaPreview): Partial<MapeoColumnas> {
  if (!cabecera) return {}
  const titulos = cabecera.celdas.map((c) => normalizarTitulo(c ?? ''))
  const usadas = new Set<number>()
  const sugeridas: Partial<MapeoColumnas> = {}
  for (const campo of ['colSaldo', 'colNumeroFila', 'colCodigo', 'colCliente'] as const) {
    const i = titulos.findIndex(
      (t, j) => !usadas.has(j) && cabecera.celdas[j]?.trim() && PISTAS[campo](t),
    )
    if (i >= 0) {
      sugeridas[campo] = i
      usadas.add(i)
    }
  }
  return sugeridas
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

/**
 * Cuántos pueden salir con un rango: los del rango menos las partidas específicas **que caen dentro** (2026-10-08).
 * Antes se restaban todas, aunque estuvieran fuera del rango, y la estimación salía corta.
 */
export function registrosQuePuedenSalir(
  total: number,
  desde: number | null,
  hasta: number | null,
  posicionesPartidas: readonly number[],
): number {
  const d = desde ?? 1
  const h = Math.min(hasta ?? total, total)
  const adentro = posicionesPartidas.filter((p) => p >= d && p <= h).length
  return Math.max(0, registrosDelRango(total, desde, hasta) - adentro)
}

/** Un monto o una cantidad como se ve en una celda: «1037.5», «1.234,56», «(500,00)», «-», «Bs 99,90». */
const PARECE_NUMERO = /^[-−‐–(]?\s*(bs\.?|\$us|us\$|\$)?\s*[\d.,]*\d[\d.,]*\s*\)?$|^[-−‐–]$/i

/**
 * La fila que probablemente es la cabecera, como sugerencia editable (2026-10-08): la primera con al menos dos
 * celdas de texto y ningún número, seguida de una fila con datos que tienen algún número. Así se saltan una carátula
 * de tres celdas («Empresa · Gestión 2025 · Página 1») y la fila agrupadora de una cabecera de dos filas. Si nada
 * encaja (una población sin números), la regla de antes: la primera con tres celdas o más.
 */
export function filaCabeceraProbable(filas: readonly FilaPreview[]): number | null {
  const llenas = (f: FilaPreview) => f.celdas.map((c) => c.trim()).filter(Boolean)
  for (let i = 0; i < filas.length; i++) {
    const celdas = llenas(filas[i]!)
    if (celdas.length < 2 || celdas.some((c) => PARECE_NUMERO.test(c))) continue
    const siguiente = filas.slice(i + 1).find((f) => llenas(f).length > 0)
    if (siguiente && llenas(siguiente).length >= 2 && llenas(siguiente).some((c) => PARECE_NUMERO.test(c))) {
      return filas[i]!.numeroFilaExcel
    }
  }
  return (filas.find((f) => llenas(f).length >= 3) ?? filas[0])?.numeroFilaExcel ?? null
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
  /** Si se filtra como número (V45). Decide qué condiciones se ofrecen. */
  numerica: boolean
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

/** Cuántas filas se nombran en un aviso; las demás, contadas. */
const MAX_FILAS_EN_AVISO = 10

/**
 * El aviso de los saldos que no eran un monto (2026-10-09): «Las filas 12 («N/A») y 15 («s/d») tenían un saldo que no es
 * un monto: esos registros entraron sin saldo.» Con muchas, las primeras y cuántas más.
 */
export function avisoSaldosIlegibles(saldos: readonly { fila: number; valor: string }[]): string | null {
  if (!saldos.length) return null
  const nombradas = saldos.slice(0, MAX_FILAS_EN_AVISO).map((s) => `${s.fila} («${s.valor}»)`)
  const resto = saldos.length - nombradas.length
  const lista =
    resto > 0
      ? `${nombradas.join(', ')} y ${resto} más`
      : nombradas.length === 1
        ? nombradas[0]
        : `${nombradas.slice(0, -1).join(', ')} y ${nombradas[nombradas.length - 1]}`
  return saldos.length === 1
    ? `La fila ${lista} tenía un saldo que no es un monto: ese registro entró sin saldo.`
    : `Las filas ${lista} tenían un saldo que no es un monto: esos registros entraron sin saldo.`
}

export function columnasDeLaPoblacion(
  columnas: string[] | null | undefined,
  etiquetas: EtiquetasPoblacion | null | undefined,
  /** Cuáles son numéricas (V45). Sin el dato, solo la del importe. */
  numericas?: boolean[] | null,
): ColumnaPoblacion[] {
  if (!columnas) {
    return [
      {
        clave: 'numero',
        titulo: 'N°',
        esImporte: false,
        numerica: true,
        valor: (r) => r.numeroFila ?? r.numeroRegistro ?? null,
      },
      { clave: 'codigo', titulo: 'Código', esImporte: false, numerica: false, valor: (r) => r.codigo },
      { clave: 'cliente', titulo: 'Cliente', esImporte: false, numerica: false, valor: (r) => r.cliente },
      { clave: 'saldo', titulo: 'Saldo', esImporte: true, numerica: true, valor: (r) => r.saldo },
    ]
  }
  return columnas.map((titulo, i) => ({
    clave: `c${i}`,
    titulo,
    esImporte: etiquetas?.indiceImporte === i,
    numerica: numericas?.[i] ?? etiquetas?.indiceImporte === i,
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

/**
 * La página donde está un número de registro, para «Ir al registro» (2026-10-02): el número de registro va de 1 a N
 * sin huecos y la población se pagina en ese orden, así que la página sale de una cuenta. `null` si el número no es
 * de la población.
 */
export function paginaDelRegistro(registro: number | null | undefined, total: number, tamano: number): number | null {
  if (registro == null || !Number.isInteger(registro) || registro < 1 || registro > total || tamano < 1) return null
  return Math.floor((registro - 1) / tamano)
}

/** Qué parte de la muestra se ve: toda, solo lo sorteado o solo las partidas específicas (2026-10-02). */
export type FiltroMuestra = 'TODOS' | 'ALEATORIO' | 'PARTIDA_ESPECIFICA'

/**
 * Filtra la muestra por tipo y por texto, en el navegador: la muestra entera ya está en memoria (son decenas de
 * registros, no miles). Un número busca ese registro; un texto, lo que devuelva `textoDe` (el código y la
 * descripción), sin distinguir mayúsculas.
 */
export function filtrarMuestra<E extends { tipo: string; posicion: number | null }>(
  elementos: E[],
  filtro: FiltroMuestra,
  buscar: string,
  textoDe: (e: E) => string,
): E[] {
  const texto = buscar.trim().toLocaleLowerCase('es')
  return elementos.filter((e) => {
    if (filtro !== 'TODOS' && e.tipo !== filtro) return false
    if (!texto) return true
    return String(e.posicion) === texto || textoDe(e).toLocaleLowerCase('es').includes(texto)
  })
}

/** La suma de una columna de importe en unos registros; los vacíos o no numéricos no suman. */
export function sumaDeImporte<R>(registros: R[], valor: (r: R) => ValorCelda): number {
  return registros.reduce((total, r) => {
    const v = valor(r)
    return typeof v === 'number' && Number.isFinite(v) ? total + v : total
  }, 0)
}

/**
 * Lo mínimo que pide «Sortear» en la justificación del tamaño (V75, sugerencia del tribunal, 2026-12-10). El backend
 * pide lo mismo (`MuestreoService.MINIMO_JUSTIFICACION`).
 */
export const MINIMO_JUSTIFICACION_SORTEO = 20

/** Por qué la justificación no alcanza para sortear, o `null` si alcanza. Cuentan los caracteres sin los espacios de los bordes. */
export function motivoJustificacionInsuficiente(texto: string | null | undefined): string | null {
  const largo = (texto ?? '').trim().length
  if (largo === 0) return 'Antes de sortear, explica por qué elegiste ese tamaño de muestra'
  if (largo < MINIMO_JUSTIFICACION_SORTEO) {
    return `Explícalo con un poco más de detalle: al menos ${MINIMO_JUSTIFICACION_SORTEO} caracteres (van ${largo})`
  }
  return null
}

/**
 * Los registros de un sorteo del historial, para leerlos de un vistazo: «3, 7, 12» o, si son muchos, los primeros y
 * cuántos más («3, 7, 12, 15, 20, 31, 44, 52 y 17 más»). En el orden del sorteo, con repeticiones si las hubo.
 */
export function resumirRegistros(posiciones: readonly number[], maximo = 8): string {
  if (posiciones.length === 0) return '—'
  if (posiciones.length <= maximo) return posiciones.join(', ')
  return `${posiciones.slice(0, maximo).join(', ')} y ${posiciones.length - maximo} más`
}
