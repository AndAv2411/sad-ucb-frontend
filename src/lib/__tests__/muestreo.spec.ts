import { describe, expect, it } from 'vitest'
import {
  columnasDeLaPoblacion,
  filtrarMuestra,
  sumaDeImporte,
  formatearCelda,
  SEMILLA_MAXIMA,
  SIN_COLUMNA,
  columnaParaApi,
  etiquetaColumna,
  filaHeaderDesdeCabecera,
  letraColumna,
  motivoMapeoInvalido,
  nuevaSemilla,
  paginaDelRegistro,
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

/** Poblaciones de cualquier tipo (V42, 2026-10-01). */
describe('lib/muestreo · columnas de la población', () => {
  it('formatea el importe como monto, los enteros sin separador y los decimales con coma', () => {
    expect(formatearCelda(1234.5, true)).toBe('1.234,50')
    expect(formatearCelda(1234567890123, false)).toBe('1234567890123')
    expect(formatearCelda(2.5, false)).toBe('2,5')
    expect(formatearCelda('31/03/2025', false)).toBe('31/03/2025')
    expect(formatearCelda(null, true)).toBe('—')
    expect(formatearCelda(null, false)).toBe('')
  })

  it('usa las columnas del Excel si las hay, y las cuatro de siempre si no', () => {
    const delExcel = columnasDeLaPoblacion(['Código', 'Valor'], {
      numero: null,
      codigo: 'Código',
      descripcion: null,
      importe: 'Valor',
      indiceImporte: 1,
    })
    expect(delExcel.map((c) => c.titulo)).toEqual(['Código', 'Valor'])
    expect(delExcel.map((c) => c.esImporte)).toEqual([false, true])
    const registro = { datos: ['A-1', 10], codigo: 'A-1', cliente: null, saldo: 10 }
    expect(delExcel[1]!.valor(registro)).toBe(10)

    expect(columnasDeLaPoblacion(null, null).map((c) => c.titulo)).toEqual(['N°', 'Código', 'Cliente', 'Saldo'])
  })
})

/** «Ir al registro» de la población (2026-10-02): la página sale de una cuenta, porque el n.º va de 1 a N sin huecos. */
describe('paginaDelRegistro', () => {
  it('da la página donde está el registro', () => {
    expect(paginaDelRegistro(1, 100, 20)).toBe(0)
    expect(paginaDelRegistro(20, 100, 20)).toBe(0)
    expect(paginaDelRegistro(21, 100, 20)).toBe(1)
    expect(paginaDelRegistro(100, 100, 50)).toBe(1)
  })

  it('nada si el número no es de la población', () => {
    expect(paginaDelRegistro(0, 100, 20)).toBeNull()
    expect(paginaDelRegistro(101, 100, 20)).toBeNull()
    expect(paginaDelRegistro(2.5, 100, 20)).toBeNull()
    expect(paginaDelRegistro(null, 100, 20)).toBeNull()
  })
})

/** La tabla del resultado (2026-10-02): filtro por tipo, búsqueda y la suma del importe de lo que se ve. */
describe('filtrarMuestra y sumaDeImporte', () => {
  const muestra = [
    { tipo: 'PARTIDA_ESPECIFICA', posicion: 3, codigo: 'INV-0003', importe: 100 as number | null },
    { tipo: 'ALEATORIO', posicion: 12, codigo: 'INV-0012', importe: 250.5 },
    { tipo: 'ALEATORIO', posicion: 30, codigo: 'INV-0030', importe: null },
  ]
  const texto = (e: { codigo: string }) => e.codigo

  it('filtra por tipo', () => {
    expect(filtrarMuestra(muestra, 'ALEATORIO', '', texto).map((e) => e.posicion)).toEqual([12, 30])
    expect(filtrarMuestra(muestra, 'PARTIDA_ESPECIFICA', '', texto).map((e) => e.posicion)).toEqual([3])
    expect(filtrarMuestra(muestra, 'TODOS', '', texto)).toHaveLength(3)
  })

  it('un número busca el registro; un texto, el código, sin mayúsculas', () => {
    expect(filtrarMuestra(muestra, 'TODOS', ' 12 ', texto).map((e) => e.posicion)).toEqual([12])
    expect(filtrarMuestra(muestra, 'TODOS', 'inv-00', texto)).toHaveLength(3)
    expect(filtrarMuestra(muestra, 'PARTIDA_ESPECIFICA', 'inv-0012', texto)).toEqual([])
  })

  it('suma el importe sin contar los vacíos', () => {
    expect(sumaDeImporte(muestra, (e) => e.importe)).toBe(350.5)
    expect(sumaDeImporte([], (e: { importe: number }) => e.importe)).toBe(0)
  })
})
