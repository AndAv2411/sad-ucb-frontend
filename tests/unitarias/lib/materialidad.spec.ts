import { describe, expect, it } from 'vitest'
import {
  calcularCriterio,
  escaleraDeUmbrales,
  calcularMaterialidad,
  diferenciaRedondeo,
  fraccionAPorcentaje,
  porcentajeAFraccion,
  redondearMonto,
  motivoPorcentajeFueraDelRango,
  motivoDesempenoFueraDeRango,
  BASES_REFERENCIA,
  baseDeDesempeno,
  baseDesdeTexto,
  rangoDeBase,
  rangoSugeridoDistinto,
  calcularMaterialidadEspecifica,
  posicionEnCriterio,
} from '@/lib/materialidad'

/**
 * Cálculo de materialidad (4.1).
 *
 * Reproduce las fórmulas de `MaterialidadService` para la vista previa. Lo que
 * más vigila este archivo es la **doble escala de porcentaje** del contrato:
 * `porcentajeSeleccionado` va en fracción (0.05 = 5 %) y `rangoPieMin/Max` en
 * puntos (3.00 = 3 %). Confundirlas da un resultado 100 veces mayor o menor
 * **sin ningún error** — el backend acepta el número igual.
 */
describe('lib/materialidad', () => {
  describe('conversión de porcentajes', () => {
    it('convierte lo que se escribe en lo que espera el backend', () => {
      expect(porcentajeAFraccion(5)).toBe(0.05)
      expect(porcentajeAFraccion(0.5)).toBe(0.005)
      expect(porcentajeAFraccion(75)).toBe(0.75)
    })

    it('y de vuelta para mostrar lo que llega guardado', () => {
      expect(fraccionAPorcentaje(0.05)).toBe(5)
      expect(fraccionAPorcentaje(0.75)).toBe(75)
    })

    /** Ida y vuelta sin deriva: es lo que garantiza que reabrir el formulario no cambie el dato. */
    it('va y vuelve sin perder el valor', () => {
      for (const p of [0.5, 1, 3, 5, 70, 75, 80]) {
        expect(fraccionAPorcentaje(porcentajeAFraccion(p))).toBe(p)
      }
    })

    it('deja pasar el nulo en vez de convertirlo en cero', () => {
      expect(porcentajeAFraccion(null)).toBeNull()
      expect(fraccionAPorcentaje(null)).toBeNull()
    })
  })

  describe('calcularMaterialidad', () => {
    /** El porcentaje va en FRACCIÓN: base × 0.05, sin dividir entre 100. */
    it('multiplica la base por la fracción', () => {
      expect(calcularMaterialidad(12_500_000, 0.05)).toBe(625_000)
      expect(calcularMaterialidad(2_000_000, 0.005)).toBe(10_000)
    })

    /**
     * `12500000 * 0.05` en JavaScript no da exactamente 625000 por la
     * representación binaria de 0.05. Para una vista previa de montos, un
     * decimal de basura arruinaría la lectura.
     */
    it('no arrastra basura decimal de coma flotante', () => {
      const r = calcularMaterialidad(12_500_000, 0.05)!
      expect(Number.isInteger(r)).toBe(true)
      expect(String(r)).not.toContain('e')
    })

    /** Sin base o sin porcentaje no hay cálculo — y `null` no es `0`. */
    it('devuelve null si falta un dato, no cero', () => {
      expect(calcularMaterialidad(null, 0.05)).toBeNull()
      expect(calcularMaterialidad(1000, null)).toBeNull()
    })
  })

  describe('calcularCriterio', () => {
    /**
     * Acá el porcentaje va en PUNTOS, así que sí se divide entre 100. Es la
     * diferencia con `calcularMaterialidad`, y el motivo de que sean dos
     * funciones y no una con un parámetro.
     */
    it('divide entre 100 porque el rango viene en puntos', () => {
      expect(calcularCriterio(10_000_000, 3)).toBe(300_000)
      expect(calcularCriterio(10_000_000, 5)).toBe(500_000)
    })

    /** La prueba de que no se pueden intercambiar: el mismo número da resultados distintos. */
    it('no es intercambiable con calcularMaterialidad', () => {
      expect(calcularCriterio(1_000_000, 5)).toBe(50_000)
      expect(calcularMaterialidad(1_000_000, 5)).toBe(5_000_000)
    })
  })

  describe('diferenciaRedondeo', () => {
    /** Redondear es criterio del auditor; lo que importa es que la diferencia se vea. */
    it('muestra cuánto se apartó el redondeo del cálculo', () => {
      expect(diferenciaRedondeo(625_000, 630_000)).toBe(5_000)
      expect(diferenciaRedondeo(625_000, 600_000)).toBe(-25_000)
      expect(diferenciaRedondeo(625_000, 625_000)).toBe(0)
    })

    it('no calcula nada si falta alguno', () => {
      expect(diferenciaRedondeo(null, 1000)).toBeNull()
      expect(diferenciaRedondeo(1000, null)).toBeNull()
    })
  })

  it('redondearMonto respeta los decimales pedidos', () => {
    expect(redondearMonto(1234.5678)).toBe(1234.57)
    expect(redondearMonto(0.055, 3)).toBe(0.055)
  })
})

/**
 * El % seleccionado tiene que caer dentro del rango PIE elegido. Los tres valores en unidades de
 * pantalla: el rango en puntos porcentuales y el porcentaje como porcentaje (5 = 5 %). La misma regla
 * está en `MaterialidadService` del backend, con los mismos casos en `MaterialidadControllerTest`.
 */
describe('motivoPorcentajeFueraDelRango', () => {
  it('dentro del rango no hay motivo', () => {
    expect(motivoPorcentajeFueraDelRango(1, 0.5, 2)).toBeNull()
  })

  /** Los bordes cuentan como dentro: 5 % en un rango de 3 a 5 es válido. */
  it('los bordes cuentan como dentro', () => {
    expect(motivoPorcentajeFueraDelRango(3, 3, 5)).toBeNull()
    expect(motivoPorcentajeFueraDelRango(5, 3, 5)).toBeNull()
  })

  it('por debajo o por encima da el motivo, con los tres valores', () => {
    expect(motivoPorcentajeFueraDelRango(0.25, 0.5, 2)).toBe(
      'El % seleccionado (0,25 %) tiene que estar dentro del rango PIE (0,5 % – 2 %).',
    )
    expect(motivoPorcentajeFueraDelRango(5, 0.5, 2)).toMatch(/\(5 %\).*\(0,5 % – 2 %\)/)
  })

  /** Sin los tres valores no hay nada que comparar: el formulario se puede llenar en cualquier orden. */
  it('sin rango o sin porcentaje no dice nada', () => {
    expect(motivoPorcentajeFueraDelRango(5, null, 2)).toBeNull()
    expect(motivoPorcentajeFueraDelRango(5, 0.5, null)).toBeNull()
    expect(motivoPorcentajeFueraDelRango(null, 0.5, 2)).toBeNull()
    expect(motivoPorcentajeFueraDelRango(undefined, undefined, undefined)).toBeNull()
  })

  /** Ese caso ya tiene su propio error: un segundo aviso encima solo confundiría. */
  it('con el rango invertido no agrega un segundo error', () => {
    expect(motivoPorcentajeFueraDelRango(4, 5, 3)).toBeNull()
  })
})

/**
 * El % de desempeño y su rango: el ejemplo de la cátedra es un rango de 70 % a 80 % ("rango % para no
 * PIE") y un % elegido de 75 %. Es la misma regla que la del % seleccionado, con otros nombres.
 */
describe('motivoDesempenoFueraDeRango', () => {
  it('el ejemplo de la cátedra: 75 % dentro de 70 %–80 %', () => {
    expect(motivoDesempenoFueraDeRango(75, 70, 80)).toBeNull()
  })

  it('los bordes cuentan como dentro', () => {
    expect(motivoDesempenoFueraDeRango(70, 70, 80)).toBeNull()
    expect(motivoDesempenoFueraDeRango(80, 70, 80)).toBeNull()
  })

  it('fuera del rango dice de qué % y de qué rango se habla', () => {
    expect(motivoDesempenoFueraDeRango(60, 70, 80)).toBe(
      'El % de desempeño (60 %) tiene que estar dentro del rango de desempeño (70 % – 80 %).',
    )
    expect(motivoDesempenoFueraDeRango(85, 70, 80)).toMatch(/\(85 %\)/)
  })

  it('sin rango no compara: pedir el rango es otra regla, la del esquema', () => {
    expect(motivoDesempenoFueraDeRango(75, null, null)).toBeNull()
  })

  /** Los textos por defecto siguen siendo los del % seleccionado. */
  it('sin nombres, la regla general habla del % seleccionado y del rango PIE', () => {
    expect(motivoPorcentajeFueraDelRango(5, 0.5, 2)).toMatch(/% seleccionado.*rango PIE/)
  })
})

/**
 * La materialidad de desempeño sale de la global redondeada, y si no hay redondeo, de la calculada
 * (2026-09-23). Los dos casos de la cátedra difieren justo en esto: MACOFI redondea, BEBA no.
 */
describe('baseDeDesempeno', () => {
  it('cuando hay redondeo, manda el redondeo (caso MACOFI)', () => {
    expect(baseDeDesempeno(15000, 14813.3)).toBe(15000)
  })

  it('sin redondeo usa el calculado (caso BEBA, que no redondea nada)', () => {
    expect(baseDeDesempeno(null, 1965925.82)).toBe(1965925.82)
    expect(baseDeDesempeno(undefined, 1965925.82)).toBe(1965925.82)
  })

  it('sin ninguno de los dos no hay base', () => {
    expect(baseDeDesempeno(null, null)).toBeNull()
  })

  /** Un redondeo a cero es una decisión, no un dato faltante: no debe caer al calculado. */
  it('un redondeo en cero se respeta', () => {
    expect(baseDeDesempeno(0, 14813.3)).toBe(0)
  })
})

/**
 * Los ocho rangos de la tabla de la cátedra, pinchados uno por uno.
 *
 * Es el equivalente de `elFactorReproduceLaTablaPublicada` del backend: son el puente entre el código y el
 * material del curso, y **están confirmados por dos casos independientes** (MACOFI/SOBOCE y BEBA, que traen
 * la misma tabla). No se tocan sin una fuente que diga otra cosa.
 */
describe('BASES_REFERENCIA', () => {
  const porClave = (c: string) => BASES_REFERENCIA.find((b) => b.clave === c)!

  it.each([
    ['INGRESOS', [0.5, 1], [0.5, 3]],
    ['ACTIVOS', [0.5, 1], [0.5, 3]],
    ['UTILIDAD', [3, 5], [3, 10]],
    ['PATRIMONIO', [0.5, 2], [1, 5]],
  ])('%s: PIE %j y no PIE %j', (clave, pie, noPie) => {
    const base = porClave(clave as string)
    expect([base.pie[0], base.pie[1]]).toEqual(pie)
    expect([base.noPie[0], base.noPie[1]]).toEqual(noPie)
  })

  it('rangoDeBase elige la columna según el tipo de entidad', () => {
    expect(rangoDeBase(porClave('UTILIDAD'), true)).toEqual([3, 5])
    expect(rangoDeBase(porClave('UTILIDAD'), false)).toEqual([3, 10])
  })

  /** El caso MACOFI: no cotiza en bolsa, base utilidad antes de impuestos, y usa 3–10. */
  it('reproduce el rango que usó el caso de la cátedra', () => {
    expect(rangoDeBase(porClave('UTILIDAD'), false)).toEqual([3, 10])
  })

  /** El caso BEBA: base ingresos, no PIE, rango 0,5–3, y elige 2 % dentro de él. */
  it('reproduce el rango del otro caso', () => {
    expect(rangoDeBase(porClave('INGRESOS'), false)).toEqual([0.5, 3])
  })
})

describe('baseDesdeTexto', () => {
  it('reconoce las cuatro bases por su nombre', () => {
    expect(baseDesdeTexto('Ingresos')?.clave).toBe('INGRESOS')
    expect(baseDesdeTexto('Total activo')?.clave).toBe('ACTIVOS')
    expect(baseDesdeTexto('Utilidad antes de impuestos')?.clave).toBe('UTILIDAD')
    expect(baseDesdeTexto('Patrimonio')?.clave).toBe('PATRIMONIO')
  })

  /** Como aparecen escritas en los papeles: abreviadas, con puntos y sin acentos. */
  it('tolera abreviaturas, acentos y mayúsculas de los papeles reales', () => {
    expect(baseDesdeTexto('U.ANT.IMPUESTOS')?.clave).toBe('UTILIDAD')
    expect(baseDesdeTexto('GANANCIA ANTES DE IMPUESTO')?.clave).toBe('UTILIDAD')
    expect(baseDesdeTexto('Activo Neto (Patrimonio)')?.clave).toBe('PATRIMONIO')
    expect(baseDesdeTexto('ventas netas')?.clave).toBe('INGRESOS')
  })

  /**
   * "Utilidad antes de impuestos" contiene "utilidad", que también es sinónimo. Gana el más largo, o la
   * base más común se comería a la más específica.
   */
  it('prefiere el sinónimo más específico', () => {
    expect(baseDesdeTexto('Utilidad antes de impuestos')?.clave).toBe('UTILIDAD')
    expect(baseDesdeTexto('Patrimonio neto')?.clave).toBe('PATRIMONIO')
  })

  it('una base que no está en la tabla no se fuerza', () => {
    expect(baseDesdeTexto('Costo de ventas por sucursal')).toBeNull()
    expect(baseDesdeTexto('')).toBeNull()
    expect(baseDesdeTexto(null)).toBeNull()
  })
})

/**
 * El caso que importa: marcar "Empresa PIE" con el rango ya cargado dejaba el número mal en silencio,
 * porque el checkbox no hacía nada. Ahora se ofrece el rango que corresponde.
 */
describe('rangoSugeridoDistinto', () => {
  it('no sugiere nada cuando el rango ya es el de la tabla', () => {
    expect(rangoSugeridoDistinto('Utilidad antes de impuestos', false, 3, 10)).toBeNull()
  })

  it('al pasar a PIE, ofrece el rango de la otra columna', () => {
    expect(rangoSugeridoDistinto('Utilidad antes de impuestos', true, 3, 10)).toEqual([3, 5])
  })

  it('también ofrece cuando el rango está a medias o en blanco', () => {
    expect(rangoSugeridoDistinto('Ingresos', false, null, null)).toEqual([0.5, 3])
    expect(rangoSugeridoDistinto('Ingresos', false, 0.5, null)).toEqual([0.5, 3])
  })

  /** Con una base que no está en la tabla no hay nada que sugerir, y no se inventa. */
  it('no sugiere nada si la base no se reconoce', () => {
    expect(rangoSugeridoDistinto('Costo de ventas', false, 1, 2)).toBeNull()
  })
})

/**
 * La materialidad específica por cuenta: desempeño × √(saldo ÷ base).
 *
 * Los cuatro montos vienen del caso BEBA de la cátedra, que trae la fórmula escrita en la celda. Es el
 * puente entre el código y su material: si esto se cae, el número de la pantalla dejó de coincidir con
 * su papel, y no se toca sin una fuente que diga otra cosa.
 */
describe('calcularMaterialidadEspecifica', () => {
  /** Desempeño 1.474.444,37 y base los ingresos, 98.296.291,08. */
  const beba = (saldo: number) => calcularMaterialidadEspecifica(1474444.37, 98296291.08, saldo)

  it.each([
    ['Cuenta corriente', 10255048.79, 476243.09],
    ['Cuentas por cobrar comerciales', 5278840.62, 341687.51],
    ['Cuentas por cobrar comerciales', 4099500.29, 301110.07],
    ['Maquinaria', 18506163.26, 639761.38],
  ])('%s con saldo %d da %d', (_cuenta, saldo, esperado) => {
    expect(beba(saldo)).toBe(esperado)
  })

  /** El otro caso, que redondea y usa el total del activo como base. */
  it('reproduce también el caso que redondea: 11.300 × √(1.096.481 ÷ 2.238.364)', () => {
    expect(calcularMaterialidadEspecifica(11300, 2238364, 1096481)).toBe(7908.86)
  })

  /** Sin denominador no hay raíz que sacar, y un cero sería presentar un dato faltante como resultado. */
  it('sin base, sin desempeño o sin saldo no calcula', () => {
    expect(calcularMaterialidadEspecifica(null, 100, 10)).toBeNull()
    expect(calcularMaterialidadEspecifica(100, null, 10)).toBeNull()
    expect(calcularMaterialidadEspecifica(100, 100, null)).toBeNull()
  })

  it('una base en cero o negativa no calcula', () => {
    expect(calcularMaterialidadEspecifica(100, 0, 10)).toBeNull()
    expect(calcularMaterialidadEspecifica(100, -5, 10)).toBeNull()
  })

  it('un saldo negativo no calcula: la raíz de un negativo no es un monto', () => {
    expect(calcularMaterialidadEspecifica(100, 100, -1)).toBeNull()
  })

  /** Un saldo igual a la base da la materialidad de desempeño entera: √1 = 1. */
  it('con el saldo igual a la base devuelve el desempeño completo', () => {
    expect(calcularMaterialidadEspecifica(11300, 2238364, 2238364)).toBe(11300)
  })

  /** A mayor saldo, mayor materialidad: si se invirtiera, la pantalla mentiría sin dar error. */
  it('crece con el saldo', () => {
    expect(beba(18506163.26)!).toBeGreaterThan(beba(10255048.79)!)
    expect(beba(10255048.79)!).toBeGreaterThan(beba(4099500.29)!)
  })
})

/** La barra del criterio min–max de la pantalla (2026-10-02). */
describe('posicionEnCriterio', () => {
  it('ubica el valor dentro del rango, de 0 a 1', () => {
    expect(posicionEnCriterio(15000, 10000, 20000)).toEqual({ posicion: 0.5, dentro: true })
    expect(posicionEnCriterio(10000, 10000, 20000)).toEqual({ posicion: 0, dentro: true })
  })

  it('fuera del rango queda pegado al borde y lo dice', () => {
    expect(posicionEnCriterio(25000, 10000, 20000)).toEqual({ posicion: 1, dentro: false })
    expect(posicionEnCriterio(5000, 10000, 20000)).toEqual({ posicion: 0, dentro: false })
  })

  it('sin los tres números, o sin ancho, no hay barra', () => {
    expect(posicionEnCriterio(null, 1, 2)).toBeNull()
    expect(posicionEnCriterio(1, 2, 2)).toBeNull()
  })
})

/** La escalera de umbrales de 4.1 (2026-10-05): de la más amplia a la más estricta, cada una contra la global. */
describe('escaleraDeUmbrales', () => {
  it('global, desempeño y las específicas de mayor a menor, con su parte de la global', () => {
    const e = escaleraDeUmbrales(490000, 365000, [
      { cuenta: 'Cuentas por cobrar', monto: 119208.5 },
      { cuenta: 'Inventarios', monto: 187029.68 },
      { cuenta: '  ', monto: 1000 },
      { cuenta: 'Sin calcular', monto: null },
    ])
    expect(e.map((x) => x.etiqueta)).toEqual([
      'Materialidad global',
      'Materialidad de desempeño',
      'Inventarios',
      'Cuentas por cobrar',
    ])
    expect(e[0]!.proporcion).toBe(1)
    expect(e[1]!.proporcion).toBeCloseTo(0.7449, 4)
    expect(e.map((x) => x.tipo)).toEqual(['global', 'desempeno', 'especifica', 'especifica'])
  })

  it('sin la global no hay con qué comparar', () => {
    expect(escaleraDeUmbrales(null, 365000, [])).toEqual([])
    expect(escaleraDeUmbrales(0, 365000, [])).toEqual([])
  })

  it('sin desempeño, la global y nada más', () => {
    expect(escaleraDeUmbrales(490000, null, []).map((x) => x.tipo)).toEqual(['global'])
  })
})
