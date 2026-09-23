import { describe, expect, it } from 'vitest'
import {
  etiquetaColumna,
  filaHeaderDesdeCabecera,
  indiceEnPreview,
  letraColumna,
  motivoMapeoInvalido,
  totalColumnas,
  columnaParaApi,
  motivoFactorConfianza,
  materialidadEjecucionSugerida,
  SIN_COLUMNA,
  type FilaPreview,
} from '@/lib/muestreo'

/**
 * Mapeo de columnas del Excel de población (4.2, paso A).
 *
 * Lo que vigila este archivo es la **doble convención de índices** del
 * contrato: `numeroFilaExcel` es base 1, `celdas` es base 0, y `filaHeader` es
 * el índice base 0 de la primera fila de **datos**. Equivocarse no produce
 * ningún error: importa la población con los campos corridos.
 */
const PREVIEW: FilaPreview[] = [
  { numeroFilaExcel: 1, celdas: ['Reporte de cuentas por cobrar'] },
  { numeroFilaExcel: 2, celdas: [] },
  { numeroFilaExcel: 3, celdas: ['N°', 'Código', 'Cliente', 'Saldo'] },
  { numeroFilaExcel: 4, celdas: ['1', 'C-001', 'Empresa A', '15000'] },
  { numeroFilaExcel: 5, celdas: ['2', 'C-002', 'Empresa B', '8200'] },
]

describe('lib/muestreo', () => {
  describe('filaHeaderDesdeCabecera', () => {
    /**
     * Con la cabecera en la fila 3 de Excel, los datos empiezan en el índice
     * POI 3 (fila 4). El backend recorre desde `filaHeader`, así que el valor
     * correcto es 3 — el mismo número de la cabecera, por la aritmética de
     * base 0 vs base 1.
     */
    it('traduce la fila de cabecera al índice de la primera fila de datos', () => {
      expect(filaHeaderDesdeCabecera(3)).toBe(3)
      expect(filaHeaderDesdeCabecera(1)).toBe(1)
    })
  })

  describe('totalColumnas', () => {
    /**
     * Se toma la fila más ancha, no la primera: en los Excel reales la cabecera
     * suele tener menos celdas que los datos, y usar la primera dejaría
     * columnas fuera del selector.
     */
    it('usa la fila más ancha, no la primera', () => {
      expect(totalColumnas(PREVIEW)).toBe(4)
      expect(totalColumnas([{ numeroFilaExcel: 1, celdas: ['solo una'] }])).toBe(1)
    })

    it('no rompe con una vista previa vacía', () => {
      expect(totalColumnas([])).toBe(0)
    })
  })

  describe('letraColumna', () => {
    it('numera como Excel', () => {
      expect(letraColumna(0)).toBe('A')
      expect(letraColumna(3)).toBe('D')
      expect(letraColumna(25)).toBe('Z')
      expect(letraColumna(26)).toBe('AA')
      expect(letraColumna(27)).toBe('AB')
    })
  })

  describe('etiquetaColumna', () => {
    const cabecera = PREVIEW[2]!

    it('combina la letra con el título de la cabecera', () => {
      expect(etiquetaColumna(1, cabecera)).toBe('B · Código')
      expect(etiquetaColumna(3, cabecera)).toBe('D · Saldo')
    })

    /** Una columna sin título sigue siendo elegible: se muestra solo la letra. */
    it('cae a la letra sola si la cabecera no tiene texto ahí', () => {
      expect(etiquetaColumna(9, cabecera)).toBe('J')
      expect(etiquetaColumna(0, undefined)).toBe('A')
    })
  })

  describe('indiceEnPreview', () => {
    it('encuentra la fila por su número de Excel, no por su posición', () => {
      expect(indiceEnPreview(PREVIEW, 3)).toBe(2)
      expect(indiceEnPreview(PREVIEW, 99)).toBe(-1)
    })
  })

  describe('motivoMapeoInvalido', () => {
    it('acepta un mapeo completo y sin repetir', () => {
      expect(
        motivoMapeoInvalido({ colNumeroFila: 0, colCodigo: 1, colCliente: 2, colSaldo: 3 }),
      ).toBeNull()
    })

    it('exige los cuatro campos', () => {
      expect(motivoMapeoInvalido({ colNumeroFila: 0, colCodigo: 1 })).toMatch(/cada campo/i)
    })

    /**
     * El backend **no** valida esto: importaría el mismo dato en dos campos sin
     * quejarse, y el error solo se notaría al revisar la población cargada.
     */
    it('rechaza dos campos apuntando a la misma columna', () => {
      expect(
        motivoMapeoInvalido({ colNumeroFila: 0, colCodigo: 1, colCliente: 1, colSaldo: 3 }),
      ).toMatch(/columna distinta/i)
    })

    /** "(no tiene)" en código y cliente, y numeración automática: se pueden repetir. */
    it('acepta campos sin columna, aunque sean varios', () => {
      expect(
        motivoMapeoInvalido({
          colNumeroFila: SIN_COLUMNA,
          colCodigo: SIN_COLUMNA,
          colCliente: SIN_COLUMNA,
          colSaldo: 3,
        }),
      ).toBeNull()
    })

    it('el saldo no puede quedar sin columna', () => {
      expect(
        motivoMapeoInvalido({ colNumeroFila: 0, colCodigo: 1, colCliente: 2, colSaldo: SIN_COLUMNA }),
      ).toMatch(/saldo es obligatorio/i)
    })

    /** Sin elegir (null) no es lo mismo que "no tiene" (SIN_COLUMNA). */
    it('sin elegir sigue siendo incompleto', () => {
      expect(
        motivoMapeoInvalido({ colNumeroFila: null, colCodigo: 1, colCliente: 2, colSaldo: 3 }),
      ).toMatch(/cada campo/i)
    })

    it('columnaParaApi pasa "no tiene" a null y deja la columna 0', () => {
      expect(columnaParaApi(SIN_COLUMNA)).toBeNull()
      expect(columnaParaApi(0)).toBe(0)
    })

    /** La columna 0 es válida: `!valor` la habría descartado por falsedad. */
    it('acepta la columna A (índice 0) como valor legítimo', () => {
      expect(
        motivoMapeoInvalido({ colNumeroFila: 0, colCodigo: 1, colCliente: 2, colSaldo: 3 }),
      ).toBeNull()
    })
  })
})

/** Los mismos casos que `FactorConfianzaTest.java` del backend. */
describe('motivoFactorConfianza', () => {
  it('acepta el factor con punto o coma, y con notas detrás', () => {
    for (const valido of ['3', '3.0', '3,0', ' 4,61 ', '2,31 (90 %)', '3 - 95% de confianza']) {
      expect(motivoFactorConfianza(valido)).toBeNull()
    }
  })

  /** La pregunta que motivó el control: ¿95 o 0,95? Ninguno de los dos. */
  it('rechaza el porcentaje en vez del factor', () => {
    for (const porcentaje of ['95', '0,95', '0.95', '95%']) {
      expect(motivoFactorConfianza(porcentaje)).toMatch(/es el factor, no el porcentaje/i)
    }
  })

  it('rechaza lo que no empieza con un número', () => {
    expect(motivoFactorConfianza('abc')).toMatch(/empezar con un número/i)
    expect(motivoFactorConfianza('(95 %) 3')).toMatch(/empezar con un número/i)
  })

  it('vacío no es un error: la configuración se puede guardar a medias', () => {
    expect(motivoFactorConfianza('')).toBeNull()
    expect(motivoFactorConfianza('   ')).toBeNull()
  })
})

describe('materialidadEjecucionSugerida', () => {
  it('sugiere la global calculada de 4.1 cuando no hay una guardada', () => {
    expect(materialidadEjecucionSugerida(null, 487500)).toBe(487500)
    expect(materialidadEjecucionSugerida(undefined, 487500)).toBe(487500)
  })

  /** Sin redondear: la práctica de BEBA usa todos los decimales de la calculada. */
  it('no redondea', () => {
    expect(materialidadEjecucionSugerida(null, 1965925.82)).toBe(1965925.82)
  })

  /** Lo que el auditor ya confirmó no se pisa, aunque 4.1 haya cambiado después. */
  it('no pisa una guardada', () => {
    expect(materialidadEjecucionSugerida(15000, 487500)).toBeNull()
  })

  it('no sugiere nada si 4.1 todavía no calculó', () => {
    expect(materialidadEjecucionSugerida(null, null)).toBeNull()
    expect(materialidadEjecucionSugerida(null, undefined)).toBeNull()
  })

  /** El backend exige > 0: sugerir 0 sería ofrecer un valor que después se rechaza. */
  it('no sugiere cero ni negativos', () => {
    expect(materialidadEjecucionSugerida(null, 0)).toBeNull()
    expect(materialidadEjecucionSugerida(null, -10)).toBeNull()
  })
})
