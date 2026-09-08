import { describe, expect, it } from 'vitest'
import {
  calcularCriterio,
  calcularMaterialidad,
  diferenciaRedondeo,
  fraccionAPorcentaje,
  porcentajeAFraccion,
  redondearMonto,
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
