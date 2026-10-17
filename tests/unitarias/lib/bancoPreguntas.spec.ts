import { describe, expect, it } from 'vitest'
import type { BancoPregunta } from '@/api/bancoPreguntas'
import {
  agruparPorCategoria,
  comparable,
  decodificar,
  leerCsv,
  leerTxt,
  preguntasMarcadas,
  sinNumeracion,
  vistaPrevia,
} from '@/lib/bancoPreguntas'

/** El banco de preguntas de control interno (V57): comparar, agrupar y leer lo que se carga. */
let siguiente = 1
const delBanco = (categoria: string, texto: string): BancoPregunta => ({
  id: siguiente++,
  categoria,
  texto,
  creadoEn: '2026-10-08T12:00:00Z',
  version: 'v1',
})

describe('comparar y agrupar', () => {
  it('compara sin mayúsculas, tildes, espacios de más ni signos de los bordes, como el backend', () => {
    expect(comparable('  ¿Se CONCILIAN   las cuentas?  ')).toBe('se concilian las cuentas')
    expect(comparable('La dirección revisa.')).toBe(comparable('la direccion revisa'))
    // Los signos de adentro cuentan.
    expect(comparable('¿Ventas, compras?')).toBe('ventas, compras')
  })

  it('agrupa por categoría sin partir una por una mayúscula', () => {
    const categorias = agruparPorCategoria([
      delBanco('Ventas y cuentas por cobrar', 'A'),
      delBanco('Generales', 'B'),
      delBanco('ventas y cuentas por cobrar', 'C'),
    ])
    expect(categorias.map((c) => [c.categoria, c.preguntas.length])).toEqual([
      ['Ventas y cuentas por cobrar', 2],
      ['Generales', 1],
    ])
  })
})

describe('leer lo que se carga', () => {
  it('un .txt: una por línea, sin numeración ni líneas vacías', () => {
    const texto = '1. Los procesos están identificados.\r\n\r\n2) Las autorizaciones dejan evidencia.\n- Los documentos se localizan.\n'
    expect(leerTxt(texto, 'Ventas')).toEqual([
      { categoria: 'Ventas', texto: 'Los procesos están identificados.', linea: 1, pareceOpcion: false },
      { categoria: 'Ventas', texto: 'Las autorizaciones dejan evidencia.', linea: 3, pareceOpcion: false },
      { categoria: 'Ventas', texto: 'Los documentos se localizan.', linea: 4, pareceOpcion: false },
    ])
    expect(sinNumeracion('  12.   Las   incidencias tienen responsable. ')).toBe('Las incidencias tienen responsable.')
  })

  it('las opciones de una escala («0 – No existe») se reconocen, para que entren desmarcadas', () => {
    const [pregunta, opcion] = leerTxt('1. Los procesos están identificados.\n0 – No existe', 'Ventas')
    expect(pregunta!.pareceOpcion).toBe(false)
    expect(opcion!.pareceOpcion).toBe(true)
    expect(opcion!.texto).toBe('0 – No existe')
  })

  it('un .csv con punto y coma, comillas, otras columnas y el encabezado sin tildes', () => {
    const texto = 'N°;Categoría;Pregunta;Notas\r\n1;Ventas;"¿Se concilian; cada mes?";x\r\n2;Compras;"Dice ""sí"" el jefe";\r\n;;;\r\n'
    expect(leerCsv(texto)).toEqual({
      error: null,
      entradas: [
        { categoria: 'Ventas', texto: '¿Se concilian; cada mes?', linea: 2, pareceOpcion: false },
        { categoria: 'Compras', texto: 'Dice "sí" el jefe', linea: 3, pareceOpcion: false },
      ],
    })
  })

  it('un .csv con coma y un salto de línea dentro de una pregunta', () => {
    const { entradas } = leerCsv('grupo,texto\nVentas,"Primera\nparte"\nCompras,Segunda')
    expect(entradas.map((e) => [e.categoria, e.texto, e.linea])).toEqual([
      ['Ventas', 'Primera parte', 2],
      ['Compras', 'Segunda', 4],
    ])
  })

  it('un .csv con la columna «ciclo» de la plantilla anterior se lee como categoría', () => {
    expect(leerCsv('ciclo;pregunta\nVentas;¿Se concilia?').entradas[0]!.categoria).toBe('Ventas')
  })

  it('un .csv sin las columnas esperadas lo dice', () => {
    expect(leerCsv('nombre;descripcion\nA;B').error).toContain('«categoria» y «pregunta»')
    expect(leerCsv('').error).toBe('El archivo está vacío.')
  })

  it('lee UTF-8 y, si no lo es, Windows-1252 (el .csv de Excel en Windows)', () => {
    const utf8 = new TextEncoder().encode('﻿categoria;pregunta\nNómina;¿Está?')
    expect(decodificar(utf8)).toBe('categoria;pregunta\nNómina;¿Está?')
    // «Nómina» en Windows-1252: ó = 0xF3, que no es UTF-8 válido.
    const ansi = new Uint8Array([0x4e, 0xf3, 0x6d, 0x69, 0x6e, 0x61])
    expect(decodificar(ansi)).toBe('Nómina')
  })
})

describe('la vista previa', () => {
  it('cada fila con su estado; solo las nuevas quedan marcadas', () => {
    const banco = [delBanco('Ventas', 'Las autorizaciones dejan evidencia.')]
    const filas = vistaPrevia(
      [
        { categoria: 'Ventas', texto: 'Los procesos están identificados.', linea: 1 },
        { categoria: 'ventas', texto: 'las autorizaciones dejan evidencia', linea: 2 },
        { categoria: 'Ventas', texto: '¿Los procesos están identificados?', linea: 3 },
        { categoria: 'Compras', texto: 'Los procesos están identificados.', linea: 4 },
        { categoria: '', texto: 'Sin categoría', linea: 5 },
        { categoria: 'Ventas', texto: '', linea: 6 },
        { categoria: 'Ventas', texto: '0 – No existe', linea: 7, pareceOpcion: true },
        { categoria: 'Ventas', texto: 'x'.repeat(5001), linea: 8 },
      ],
      banco,
    )
    expect(filas.map((f) => [f.estado, f.marcada])).toEqual([
      ['nueva', true],
      ['en-banco', false],
      ['repetida', false],
      ['nueva', true],
      ['sin-categoria', false],
      ['sin-texto', false],
      ['opcion', false],
      ['larga', false],
    ])
  })

  it('se mandan las marcadas que se pueden agregar, aunque se haya marcado otra cosa a mano', () => {
    const filas = vistaPrevia(
      [
        { categoria: 'Ventas', texto: 'Una', linea: 1 },
        { categoria: 'Ventas', texto: '0 – No existe', linea: 2, pareceOpcion: true },
        { categoria: '', texto: 'Sin categoría', linea: 3 },
      ],
      [],
    )
    filas[1]!.marcada = true
    filas[2]!.marcada = true
    expect(preguntasMarcadas(filas)).toEqual([
      { categoria: 'Ventas', texto: 'Una' },
      { categoria: 'Ventas', texto: '0 – No existe' },
    ])
  })
})
