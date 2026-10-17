import { describe, expect, it } from 'vitest'
import { curvaDeSalida, valorIntermedio } from '@/lib/animacion'

/** Los números que cuentan (2026-10-02). */
describe('lib/animacion', () => {
  it('la curva empieza en 0, termina en 1 y frena al final', () => {
    expect(curvaDeSalida(0)).toBe(0)
    expect(curvaDeSalida(1)).toBe(1)
    expect(curvaDeSalida(0.5)).toBeGreaterThan(0.5)
    expect(curvaDeSalida(-1)).toBe(0)
    expect(curvaDeSalida(2)).toBe(1)
  })

  it('el valor intermedio va de una punta a la otra, redondeado, también hacia abajo', () => {
    expect(valorIntermedio(0, 33, 0)).toBe(0)
    expect(valorIntermedio(0, 33, 1)).toBe(33)
    expect(valorIntermedio(0, 33, 1.4)).toBe(33)
    expect(Number.isInteger(valorIntermedio(0, 33, 0.37))).toBe(true)
    expect(valorIntermedio(20, 10, 1)).toBe(10)
  })
})
