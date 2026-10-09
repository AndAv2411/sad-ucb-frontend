import type { BancoPregunta, PreguntaDelBanco } from '@/api/bancoPreguntas'
import { nombreComparable } from '@/lib/ciclos'
import { MAX_CATEGORIA_BANCO, MAX_TEXTO_LARGO } from '@/schemas/limites'

/**
 * La lógica del banco de preguntas de control interno (V57): comparar preguntas como el backend, agrupar el banco por
 * categoría (V58), y leer lo que el administrador carga de un .txt, un .csv o del texto pegado, con la vista previa de
 * cada fila antes de guardar.
 */

/** Cuántas preguntas por carga (el tope del backend). */
export const MAX_FILAS_CARGA = 500
/** Un archivo de preguntas no pesa más que esto: más es otro tipo de archivo. */
export const MAX_BYTES_CARGA = 1024 * 1024

/** Los signos que el backend quita de los bordes: la puntuación ASCII (`\p{Punct}` de Java) y los de apertura. */
const BORDES = new RegExp('^[!-/:-@[-`{-~¿¡\\s]+|[!-/:-@[-`{-~¿¡\\s]+$', 'g')

/**
 * Una pregunta para compararla con otra, igual que `BancoPreguntaService.comparable`: sin mayúsculas, tildes,
 * espacios de más ni signos en los bordes. «¿Se concilia?» y «se concilia» son la misma.
 */
export function comparable(texto: string): string {
  return nombreComparable(texto).replace(BORDES, '')
}

export interface CategoriaBanco {
  categoria: string
  preguntas: BancoPregunta[]
}

/**
 * El banco por categoría, en el orden en que llega (el backend ya lo ordena por categoría y por carga). Las categorías
 * son del banco (V58), no ciclos: los ciclos son de cada proyecto, y se eligen al agregar.
 */
export function agruparPorCategoria(preguntas: readonly BancoPregunta[]): CategoriaBanco[] {
  const categorias = new Map<string, CategoriaBanco>()
  for (const p of preguntas) {
    const clave = nombreComparable(p.categoria)
    const categoria = categorias.get(clave) ?? { categoria: p.categoria, preguntas: [] }
    categoria.preguntas.push(p)
    categorias.set(clave, categoria)
  }
  return [...categorias.values()]
}

// --- Leer lo que se carga ---------------------------------------------------------------------------------------

/**
 * Bytes de un archivo a texto: UTF-8 si lo es; si no, Windows-1252, que es como guarda Excel un .csv en Windows (y el
 * Bloc de notas viejo un .txt). Sin la marca BOM del comienzo.
 */
export function decodificar(bytes: Uint8Array): string {
  let texto: string
  try {
    texto = new TextDecoder('utf-8', { fatal: true }).decode(bytes)
  } catch {
    texto = new TextDecoder('windows-1252').decode(bytes)
  }
  return texto.replace(/^﻿/, '')
}

/** «1. », «12) », «3- », «- », «• » al comienzo: la numeración de un documento, no parte de la pregunta. */
const NUMERACION = /^\s*(?:\(?\d{1,3}[.):\-–]|[-–•*·▪])\s+/

export function sinNumeracion(linea: string): string {
  return linea.replace(NUMERACION, '').replace(/\s+/g, ' ').trim()
}

/** «0 – No existe», «4 - Está definido…»: una opción de una escala de respuestas, no una pregunta. */
const OPCION_DE_ESCALA = /^\s*\d{1,2}\s*[-–—]\s+\S/

export interface EntradaCarga {
  categoria: string
  texto: string
  /** La línea del archivo, para que la vista previa diga dónde está cada una. */
  linea: number
  /** Parece una opción de respuesta y no una pregunta: entra desmarcada. */
  pareceOpcion?: boolean
}

/** Un .txt o lo pegado: una pregunta por línea, sin la numeración; las líneas vacías no cuentan. */
export function leerTxt(texto: string, categoria: string): EntradaCarga[] {
  return texto.split(/\r\n|\r|\n/).flatMap((cruda, i) => {
    if (!cruda.trim()) return []
    return [{ categoria, texto: sinNumeracion(cruda), linea: i + 1, pareceOpcion: OPCION_DE_ESCALA.test(cruda) }]
  })
}

export interface LecturaCsv {
  entradas: EntradaCarga[]
  /** Un problema del archivo entero (sin las columnas esperadas), en palabras. */
  error: string | null
}

/**
 * Un .csv con encabezado: columnas «categoria» y «pregunta» (sin mirar mayúsculas ni tildes; también «ciclo» o «grupo»
 * en vez de «categoria», por si se usa la plantilla del 2026-10-08, y «texto» en vez de «pregunta»), en cualquier orden
 * y con otras columnas que se ignoran. El separador se toma del encabezado (punto y coma, coma o
 * tabulación); los valores pueden ir entre comillas, con comillas dobladas adentro y saltos de línea.
 */
export function leerCsv(texto: string): LecturaCsv {
  const separador = separadorDe(texto)
  const registros = registrosCsv(texto, separador)
  const encabezado = registros[0]
  if (!encabezado) return { entradas: [], error: 'El archivo está vacío.' }
  const columnas = encabezado.celdas.map((c) => nombreComparable(c))
  const colCategoria = columnas.findIndex((c) => c === 'categoria' || c === 'ciclo' || c === 'grupo')
  const colTexto = columnas.findIndex((c) => c === 'pregunta' || c === 'texto')
  if (colCategoria < 0 || colTexto < 0) {
    return {
      entradas: [],
      error: 'La primera fila tiene que tener los nombres de las columnas: «categoria» y «pregunta».',
    }
  }
  const entradas = registros.slice(1).flatMap((r) => {
    if (r.celdas.every((c) => !c.trim())) return []
    const crudo = r.celdas[colTexto] ?? ''
    return [
      {
        categoria: (r.celdas[colCategoria] ?? '').replace(/\s+/g, ' ').trim(),
        texto: sinNumeracion(crudo),
        linea: r.linea,
        pareceOpcion: OPCION_DE_ESCALA.test(crudo),
      },
    ]
  })
  return { entradas, error: null }
}

/** El separador que más aparece en la primera línea, fuera de comillas. */
function separadorDe(texto: string): string {
  const primera = texto.split(/\r\n|\r|\n/, 1)[0] ?? ''
  const sinComillas = primera.replace(/"[^"]*"/g, '')
  const cuenta = (s: string) => sinComillas.split(s).length - 1
  const candidatos = [';', ',', '\t']
  return candidatos.reduce((mejor, s) => (cuenta(s) > cuenta(mejor) ? s : mejor), ';')
}

/** Los registros de un CSV (RFC 4180): comillas, comillas dobladas y saltos de línea dentro de un valor. */
function registrosCsv(texto: string, separador: string): { celdas: string[]; linea: number }[] {
  const registros: { celdas: string[]; linea: number }[] = []
  let celdas: string[] = []
  let celda = ''
  let entreComillas = false
  let linea = 1
  let inicio = 1
  for (let i = 0; i < texto.length; i++) {
    const c = texto[i]!
    if (entreComillas) {
      if (c === '"' && texto[i + 1] === '"') {
        celda += '"'
        i++
      } else if (c === '"') {
        entreComillas = false
      } else {
        if (c === '\n') linea++
        celda += c
      }
    } else if (c === '"') {
      entreComillas = true
    } else if (c === separador) {
      celdas.push(celda)
      celda = ''
    } else if (c === '\n' || c === '\r') {
      if (c === '\r' && texto[i + 1] === '\n') i++
      celdas.push(celda)
      registros.push({ celdas, linea: inicio })
      celdas = []
      celda = ''
      linea++
      inicio = linea
    } else {
      celda += c
    }
  }
  if (celda || celdas.length) {
    celdas.push(celda)
    registros.push({ celdas, linea: inicio })
  }
  return registros
}

// --- La vista previa --------------------------------------------------------------------------------------------

export type EstadoFila =
  | 'nueva'
  | 'en-banco'
  | 'repetida'
  | 'opcion'
  | 'sin-categoria'
  | 'sin-texto'
  | 'larga'

export interface FilaCarga extends EntradaCarga {
  estado: EstadoFila
  /** Si se agrega al guardar. Solo se pueden marcar las nuevas y las que parecen opciones. */
  marcada: boolean
}

/** Las que se pueden agregar: con algo que decir. Las repetidas y las incompletas, no. */
export function sePuedeMarcar(estado: EstadoFila): boolean {
  return estado === 'nueva' || estado === 'opcion'
}

/**
 * Cada fila con su estado, contra el banco y contra las anteriores de la misma carga. Quedan marcadas solo las nuevas;
 * las que parecen opciones de una escala («0 – No existe») se pueden marcar a mano.
 */
export function vistaPrevia(entradas: readonly EntradaCarga[], banco: readonly BancoPregunta[]): FilaCarga[] {
  const clave = (categoria: string, texto: string) => `${nombreComparable(categoria)}\n${comparable(texto)}`
  const enBanco = new Set(banco.map((p) => clave(p.categoria, p.texto)))
  const vistas = new Set<string>()
  return entradas.map((e) => {
    let estado: EstadoFila
    if (!e.texto) estado = 'sin-texto'
    else if (!e.categoria) estado = 'sin-categoria'
    else if (e.texto.length > MAX_TEXTO_LARGO || e.categoria.length > MAX_CATEGORIA_BANCO) estado = 'larga'
    else if (enBanco.has(clave(e.categoria, e.texto))) estado = 'en-banco'
    else if (vistas.has(clave(e.categoria, e.texto))) estado = 'repetida'
    else estado = e.pareceOpcion ? 'opcion' : 'nueva'
    if (estado === 'nueva' || estado === 'opcion') vistas.add(clave(e.categoria, e.texto))
    return { ...e, estado, marcada: estado === 'nueva' }
  })
}

export const TEXTO_ESTADO: Record<EstadoFila, string> = {
  nueva: 'Nueva',
  'en-banco': 'Ya está en el banco',
  repetida: 'Repetida en la carga',
  opcion: 'Parece una opción de respuesta',
  'sin-categoria': 'Le falta la categoría',
  'sin-texto': 'Le falta la pregunta',
  larga: 'Demasiado larga',
}

/** Lo que se manda al backend: las marcadas. */
export function preguntasMarcadas(filas: readonly FilaCarga[]): PreguntaDelBanco[] {
  return filas
    .filter((f) => f.marcada && sePuedeMarcar(f.estado))
    .map((f) => ({ categoria: f.categoria, texto: f.texto }))
}

// --- Plantillas ---------------------------------------------------------------------------------------------------

/** Cortas a propósito: son también el ejemplo que se muestra, y tienen que entrar sin desplazarse. */
export const PLANTILLA_TXT = [
  'Las autorizaciones dejan evidencia.',
  'Los documentos se localizan con rapidez.',
  '¿Se concilian las ventas cada mes?',
].join('\r\n')

export const PLANTILLA_CSV = [
  'categoria;pregunta',
  'Ventas;Las autorizaciones dejan evidencia.',
  'Ventas;¿Se concilian las ventas cada mes?',
  'Compras;¿Hay una orden de compra aprobada?',
].join('\r\n')
