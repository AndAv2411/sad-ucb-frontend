import { describe, expect, it } from 'vitest'
import { formatearBytes, separadorDecimal, formatearMonto } from '@/lib/formato'

/**
 * Formateo de tamaños de archivo y montos para mostrar en pantalla.
 *
 * Nada de esto viaja al backend: son funciones de presentación. Se testean
 * porque aparecen en tablas donde un número mal escalado (o un "NaN") se ve
 * inmediatamente y resta credibilidad a toda la pantalla.
 */
describe('lib/formato', () => {
  describe('formatearBytes', () => {
    /** Por debajo de 1 KB no se escala: "512 B" se lee mejor que "0,5 KB". */
    it('deja los tamaños chicos en bytes', () => {
      expect(formatearBytes(0)).toBe('0 B')
      expect(formatearBytes(999)).toBe('999 B')
    })

    /**
     * Base 1024, no 1000 — es la convención que usan los sistemas de archivos y
     * la que el usuario ve en su explorador al mirar el mismo archivo.
     */
    it('escala a KB, MB y GB en base 1024', () => {
      expect(formatearBytes(1024)).toMatch(/^1 KB$/)
      expect(formatearBytes(1024 * 1024)).toMatch(/^1 MB$/)
      expect(formatearBytes(1024 * 1024 * 1024)).toMatch(/^1 GB$/)
    })

    /**
     * El tope de subida del backend son 25 MB, y ese número aparece tanto en el
     * texto de ayuda como en el mensaje de error al rechazar un archivo. Tiene
     * que dar exactamente "25 MB", no "25,0 MB" ni "24,9 MB".
     */
    it('cubre el límite de 25 MB del backend', () => {
      expect(formatearBytes(25 * 1024 * 1024)).toBe('25 MB')
    })

    it('devuelve un guion ante valores ausentes o inválidos', () => {
      expect(formatearBytes(null)).toBe('—')
      expect(formatearBytes(undefined)).toBe('—')
      expect(formatearBytes(-1)).toBe('—')
      expect(formatearBytes(Number.NaN)).toBe('—')
    })
  })

  describe('formatearMonto', () => {
    /**
     * El backend guarda el monto y el código de moneda por separado, así que el
     * símbolo lo pone el frontend. Se usa "Bs." y "US$" como en Bolivia.
     */
    it('antepone el símbolo de la moneda', () => {
      expect(formatearMonto(1234.5, 'BOB')).toContain('Bs.')
      expect(formatearMonto(1234.5, 'USD')).toContain('US$')
    })

    /** Son importes de auditoría: siempre dos decimales, aunque sean ceros. */
    it('siempre muestra dos decimales', () => {
      expect(formatearMonto(1000)).toMatch(/1[.,]000[.,]00/)
    })

    it('devuelve un guion ante valores ausentes', () => {
      expect(formatearMonto(null, 'BOB')).toBe('—')
      expect(formatearMonto(undefined)).toBe('—')
    })
  })
})

describe('lib/formato · separadorDecimal', () => {
  /**
   * Es lo que se le muestra al usuario en el campo de la nota. Tiene que salir
   * del mismo `Intl` que usa `InputNumber`, o el ejemplo diría una cosa y el
   * componente esperaría otra.
   */
  it('coincide con lo que Intl usa por defecto en este entorno', () => {
    const esperado = new Intl.NumberFormat().formatToParts(1.5).find((p) => p.type === 'decimal')!
      .value
    expect(separadorDecimal()).toBe(esperado)
  })

  it('devuelve un solo carácter, coma o punto', () => {
    expect([',', '.']).toContain(separadorDecimal())
  })
})
