import { describe, expect, it } from 'vitest'
import {
  columnasFiltrables,
  modosDeFiltro,
  textoDelFiltro,
  textoDelOrden,
} from '@/lib/filtrosPoblacion'
import { columnasDeLaPoblacion } from '@/lib/muestreo'

/** Los filtros por columna de la población (2026-10-02, B6). */
const columnas = columnasFiltrables(
  columnasDeLaPoblacion(
    ['Código', 'Descripción', 'Valor total'],
    { numero: null, codigo: 'Código', descripcion: 'Descripción', importe: 'Valor total', indiceImporte: 2 },
    [false, false, true],
  ),
)

describe('lib/filtrosPoblacion', () => {
  it('ofrece el número de registro y las columnas de la tabla, cada una con su tipo', () => {
    expect(columnas.map((c) => [c.clave, c.numerica])).toEqual([
      ['posicion', true],
      ['c0', false],
      ['c1', false],
      ['c2', true],
    ])
  })

  /** Sin el dato de V45, solo la columna del importe es numérica. */
  it('sin el dato de V45, la del importe es la única numérica', () => {
    const sinDato = columnasDeLaPoblacion(['A', 'B'], {
      numero: null,
      codigo: null,
      descripcion: null,
      importe: 'B',
      indiceImporte: 1,
    })
    expect(sinDato.map((c) => c.numerica)).toEqual([false, true])
    expect(columnasDeLaPoblacion(null, null).map((c) => c.numerica)).toEqual([true, false, false, true])
  })

  it('cada tipo de columna tiene sus condiciones', () => {
    expect(modosDeFiltro(true).map((m) => m.modo)).toEqual([
      'MAYOR_O_IGUAL',
      'MENOR_O_IGUAL',
      'IGUAL',
      'MAYOR',
      'MENOR',
    ])
    expect(modosDeFiltro(false).map((m) => m.modo)).toEqual(['CONTIENE', 'EMPIEZA', 'IGUAL', 'NO_CONTIENE'])
  })

  it('la etiqueta de un filtro, con el número a la boliviana y el texto entre comillas', () => {
    expect(textoDelFiltro({ columna: 'c2', modo: 'MAYOR_O_IGUAL', valor: '10000.5' }, columnas)).toBe(
      'Valor total ≥ 10.000,5',
    )
    expect(textoDelFiltro({ columna: 'c1', modo: 'CONTIENE', valor: 'tornillo' }, columnas)).toBe(
      'Descripción contiene «tornillo»',
    )
    expect(textoDelFiltro({ columna: 'posicion', modo: 'MENOR', valor: '50' }, columnas)).toBe('N° de registro < 50')
  })

  it('la etiqueta del orden dice el sentido según el tipo', () => {
    expect(textoDelOrden('c2', 'DESC', columnas)).toBe('Valor total, de mayor a menor')
    expect(textoDelOrden('c1', 'ASC', columnas)).toBe('Descripción, de la A a la Z')
  })
})
