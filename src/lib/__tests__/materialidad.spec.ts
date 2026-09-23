import { describe, expect, it } from 'vitest'
import {
  calcularCriterio,
  calcularMaterialidad,
  diferenciaRedondeo,
  fraccionAPorcentaje,
  porcentajeAFraccion,
  redondearMonto,
  motivoPorcentajeFueraDelRango,
  motivoDesempenoFueraDeRango,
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
