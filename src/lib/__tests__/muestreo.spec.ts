import { describe, expect, it } from 'vitest'
import {
  SEMILLA_MAXIMA,
  SIN_COLUMNA,
  columnaParaApi,
  etiquetaColumna,
  filaHeaderDesdeCabecera,
  letraColumna,
  motivoMapeoInvalido,
  nuevaSemilla,
  registrosDelRango,
  totalColumnas,
} from '@/lib/muestreo'

/** Reglas puras del muestreo (4.2): el mapeo de columnas y lo del sorteo por semilla. */
describe('lib/muestreo', () => {
  it('la cabecera se manda tal cual: el backend empieza en la fila siguiente', () => {
    expect(filaHeaderDesdeCabecera(7)).toBe(7)
  })

  it('cuenta las columnas por la fila más ancha, y no rompe vacía', () => {
    expect(totalColumnas([{ numeroFilaExcel: 1, celdas: ['a'] }, { numeroFilaExcel: 2, celdas: ['a', 'b', 'c'] }])).toBe(3)
    expect(totalColumnas([])).toBe(0)
  })

  it('numera las columnas como Excel y les suma el título de la cabecera', () => {
    expect([0, 25, 26, 27, 701, 702].map(letraColumna)).toEqual(['A', 'Z', 'AA', 'AB', 'ZZ', 'AAA'])
    expect(etiquetaColumna(2, { numeroFilaExcel: 3, celdas: ['N°', 'Cliente', 'Saldo'] })).toBe('C · Saldo')
    expect(etiquetaColumna(5, { numeroFilaExcel: 3, celdas: ['N°'] })).toBe('F')
  })

  describe('motivoMapeoInvalido', () => {
    it('acepta un mapeo completo y sin repetir', () => {
      expect(motivoMapeoInvalido({ colNumeroFila: 0, colCodigo: 1, colCliente: 2, colSaldo: 3 })).toBeNull()
    })

    /** Desde el 2026-09-30 el muestreo es de registros: no todos tienen saldo. */
    it('el saldo puede quedar sin columna', () => {
      expect(
        motivoMapeoInvalido({ colNumeroFila: SIN_COLUMNA, colCodigo: 1, colCliente: 2, colSaldo: SIN_COLUMNA }),
      ).toBeNull()
    })

    it('hace falta al menos una columna real', () => {
      expect(
        motivoMapeoInvalido({
          colNumeroFila: SIN_COLUMNA,
          colCodigo: SIN_COLUMNA,
          colCliente: SIN_COLUMNA,
          colSaldo: SIN_COLUMNA,
        }),
      ).toMatch(/al menos una columna/)
    })

    it('exige elegir los cuatro, aunque sea "no tiene"', () => {
      expect(motivoMapeoInvalido({ colNumeroFila: 0, colCodigo: 1, colCliente: 2, colSaldo: null })).toMatch(
        /cada campo/,
      )
    })

    it('rechaza dos campos en la misma columna', () => {
      expect(motivoMapeoInvalido({ colNumeroFila: 0, colCodigo: 0, colCliente: 2, colSaldo: 3 })).toMatch(
        /distinta/,
      )
    })

    it('columnaParaApi pasa "no tiene" a null y deja la columna A', () => {
      expect(columnaParaApi(SIN_COLUMNA)).toBeNull()
      expect(columnaParaApi(0)).toBe(0)
    })
  })

  it('genera semillas enteras entre 1 y el tope, que no se repiten', () => {
    const semillas = Array.from({ length: 200 }, nuevaSemilla)
    expect(semillas.every((s) => Number.isInteger(s) && s >= 1 && s <= SEMILLA_MAXIMA)).toBe(true)
    expect(new Set(semillas).size).toBeGreaterThan(190)
  })

  it('cuenta los registros del rango, recortado a la población', () => {
    expect(registrosDelRango(100, null, null)).toBe(100)
    expect(registrosDelRango(100, 5, 8)).toBe(4)
    expect(registrosDelRango(100, 90, 200)).toBe(11)
    expect(registrosDelRango(100, 50, 10)).toBe(0)
  })
})
