import { describe, expect, it } from 'vitest'
import {
  etiquetaColumna,
  filaHeaderDesdeCabecera,
  indiceEnPreview,
  letraColumna,
  motivoMapeoInvalido,
  totalColumnas,
  columnaParaApi,
  materialidadEjecucionSugerida,
  BANDAS_CATEDRA,
  TABLA_FACTORES,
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

/**
 * La materialidad de ejecución que 4.2 sugiere: **específica de la cuenta → de desempeño → global**.
 *
 * Es el orden de los papeles de la cátedra. Antes se sugería siempre la global (venía del caso BEBA), y
 * con la específica ya calculada en 4.1 esa quedaba sin alimentar nada.
 */
describe('materialidadEjecucionSugerida', () => {
  /** El caso BEBA: sin redondeos, con sus cuatro cuentas. */
  const beba = {
    valorCalculado: 1965925.82,
    valorRedondeado: null,
    valorDesempenoCalculado: 1474444.37,
    valorDesempenoRedondeado: null,
    materialidadesEspecificas: [
      { cuenta: 'Cuenta Corriente Banco Mercantil', saldo: 10255048.79, materialidad: 476243.09, orden: 0 },
      { cuenta: 'Maquinaria', saldo: 18506163.26, materialidad: 639761.38, orden: 1 },
    ],
  }

  it('usa la materialidad específica de la cuenta examinada', () => {
    expect(materialidadEjecucionSugerida(null, beba, 'Maquinaria')).toEqual({
      monto: 639761.38,
      origen: 'ESPECIFICA',
      cuenta: 'Maquinaria',
    })
  })

  /** El nombre se compara normalizado: la ficha se escribe a mano y rara vez coincide en mayúsculas. */
  it('encuentra la cuenta aunque cambien mayúsculas, acentos o puntuación', () => {
    expect(materialidadEjecucionSugerida(null, beba, 'MAQUINARIA')?.monto).toBe(639761.38)
    expect(materialidadEjecucionSugerida(null, beba, '  maquinaria.  ')?.monto).toBe(639761.38)
  })

  /** Con una sola cuenta no hay ambigüedad posible, aunque no se haya escrito cuál se examina. */
  it('sin cuenta escrita, con una sola específica toma esa', () => {
    const una = { ...beba, materialidadesEspecificas: [beba.materialidadesEspecificas[1]!] }
    expect(materialidadEjecucionSugerida(null, una, null)).toEqual({
      monto: 639761.38,
      origen: 'ESPECIFICA',
      cuenta: 'Maquinaria',
    })
  })

  /** Con varias y sin nombre, elegir por el auditor es justamente lo que no hay que hacer. */
  it('sin cuenta escrita y con varias específicas, baja al desempeño', () => {
    expect(materialidadEjecucionSugerida(null, beba, null)).toEqual({
      monto: 1474444.37,
      origen: 'DESEMPENO',
    })
  })

  it('una cuenta que no está en 4.1 también baja al desempeño', () => {
    expect(materialidadEjecucionSugerida(null, beba, 'Inventarios')?.origen).toBe('DESEMPENO')
  })

  it('sin específicas ni desempeño, cae a la global', () => {
    const soloGlobal = {
      ...beba,
      valorDesempenoCalculado: null,
      materialidadesEspecificas: [],
    }
    expect(materialidadEjecucionSugerida(null, soloGlobal, null)).toEqual({
      monto: 1965925.82,
      origen: 'GLOBAL',
    })
  })

  /** En cada escalón manda el redondeo si lo hay: es la misma regla que rige dentro de 4.1. */
  it('prefiere el monto redondeado cuando el auditor redondeó', () => {
    const macofi = {
      valorCalculado: 14813.3,
      valorRedondeado: 15000,
      valorDesempenoCalculado: 11250,
      valorDesempenoRedondeado: 11300,
      materialidadesEspecificas: [],
    }
    expect(materialidadEjecucionSugerida(null, macofi, null)).toEqual({
      monto: 11300,
      origen: 'DESEMPENO',
    })
  })

  /** Lo que el auditor ya confirmó no se pisa, aunque 4.1 haya cambiado después. */
  it('no sugiere nada si ya hay una guardada', () => {
    expect(materialidadEjecucionSugerida(15000, beba, 'Maquinaria')).toBeNull()
  })

  it('no sugiere nada sin 4.1', () => {
    expect(materialidadEjecucionSugerida(null, null, 'Maquinaria')).toBeNull()
    expect(materialidadEjecucionSugerida(null, undefined, null)).toBeNull()
  })

  /** El backend exige > 0: ofrecer un cero sería ofrecer algo que después se rechaza. */
  it('descarta los montos en cero o negativos en cada escalón', () => {
    const cero = {
      valorCalculado: 0,
      valorRedondeado: null,
      valorDesempenoCalculado: 0,
      valorDesempenoRedondeado: null,
      materialidadesEspecificas: [{ cuenta: 'A', saldo: 1, materialidad: 0, orden: 0 }],
    }
    expect(materialidadEjecucionSugerida(null, cero, 'A')).toBeNull()
  })

  /** Una 4.1 recién abierta no tiene nada: no se inventa un número. */
  it('una 4.1 vacía no sugiere nada', () => {
    expect(
      materialidadEjecucionSugerida(null, {
        valorCalculado: null,
        valorRedondeado: null,
        valorDesempenoCalculado: null,
        valorDesempenoRedondeado: null,
        materialidadesEspecificas: [],
      }, null),
    ).toBeNull()
  })
})

/**
 * La tabla de factores del papel de la cátedra, fila por fila.
 *
 * Es el puente entre la pantalla y su material: si esto se cae, lo que el sistema muestra dejó de
 * coincidir con lo que dice su papel. Y es la misma función que usa el backend, `-ln(1 - confianza)`,
 * así que los valores tienen que seguir dando eso.
 */
describe('TABLA_FACTORES', () => {
  it.each([
    [0.5, 0.7],
    [0.55, 0.8],
    [0.6, 0.9],
    [0.65, 1.1],
    [0.7, 1.2],
    [0.75, 1.4],
    [0.8, 1.6],
    [0.85, 1.9],
    [0.9, 2.3],
    [0.95, 3],
    [0.99, 4.6],
  ])('con %s de confianza el factor es %s', (confianza, factor) => {
    const fila = TABLA_FACTORES.find((f) => f.confianza === confianza)
    expect(fila).toBeDefined()
    expect(fila!.factor).toBe(factor)
  })

  /**
   * Cada valor tiene que seguir saliendo de `-ln(1 - confianza)`.
   *
   * Se compara con una tolerancia de un decimal y no con el redondeo exacto porque **el papel no redondea
   * siempre igual**: el 65 % lo lleva hacia arriba (1,0498 → 1,1) mientras que el 60 % lo lleva hacia abajo
   * (0,9163 → 0,9). Lo que el test fija es que ninguna fila se aparte de la fórmula, no la regla de
   * redondeo que usaron.
   */
  it('todas las filas salen de la fórmula', () => {
    const desviadas = TABLA_FACTORES.filter(
      (f) => Math.abs(-Math.log(1 - f.confianza) - f.factor) > 0.06,
    )
    expect(desviadas).toEqual([])
  })

  /**
   * El 98 % queda fuera a propósito: el papel dice 3,7 y la fórmula da 3,91, así que es el único valor
   * que no encaja y parece un error de tipeo suyo. Mostrarlo obligaría a contradecir su papel o al
   * propio sistema.
   */
  it('no trae la fila del 98 %, que en el papel no cuadra', () => {
    expect(TABLA_FACTORES.find((f) => f.confianza === 0.98)).toBeUndefined()
  })

  it('va de menor a mayor confianza, y el factor sube con ella', () => {
    const confianzas = TABLA_FACTORES.map((f) => f.confianza)
    expect(confianzas).toEqual([...confianzas].sort((a, b) => a - b))
    const factores = TABLA_FACTORES.map((f) => f.factor)
    expect(factores).toEqual([...factores].sort((a, b) => a - b))
  })

  /** El valor que originó la pregunta del usuario: 95 % es 3. */
  it('95 % de confianza es factor 3', () => {
    expect(TABLA_FACTORES.find((f) => f.confianza === 0.95)!.factor).toBe(3)
  })
})

/** La segunda tabla del papel, transcrita tal cual: los tramos son texto porque así están escritos. */
describe('BANDAS_CATEDRA', () => {
  it('reproduce la tabla del papel', () => {
    expect(BANDAS_CATEDRA).toEqual([
      { riesgo: 'ALTO', confianza: '95 %', factor: '3' },
      { riesgo: 'MODERADO', confianza: '80 – 90 %', factor: '1,6 – 2,3' },
      { riesgo: 'BAJO', confianza: '65 – 75 %', factor: '1,1 – 1,4' },
    ])
  })

  /** Su fila de riesgo alto usa el mismo 95 %/3 que la otra tabla: las dos tienen que decir lo mismo. */
  it('el riesgo alto coincide con la tabla de factores', () => {
    expect(BANDAS_CATEDRA.find((b) => b.riesgo === 'ALTO')!.confianza).toBe('95 %')
    expect(TABLA_FACTORES.find((f) => f.confianza === 0.95)!.factor).toBe(3)
  })
})
