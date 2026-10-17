import { describe, expect, it } from 'vitest'
import {
  formatearBytes,
  separadorDecimal,
  formatearMonto,
  formatearFactor,
  formatearFraccionComoPorcentaje,
  bloquearSignoMenos,
  formatearDuracion,
  LOCALE_NUMEROS,
} from '@/lib/formato'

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
   * El corazón del arreglo del 2026-09-09: **lectura y escritura tienen que
   * salir de la misma constante**. Antes esta función leía el locale del
   * navegador mientras `formatearMonto` tenía `'es-BO'` escrito a mano; en una
   * máquina en inglés la pantalla mostraba `1.234,50` y el campo de al lado
   * esperaba `1234.50`. Si alguien vuelve a separar las dos mitades, falla acá.
   */
  it('sale de LOCALE_NUMEROS, no del locale del navegador', () => {
    const delDominio = new Intl.NumberFormat(LOCALE_NUMEROS)
      .formatToParts(1.5)
      .find((p) => p.type === 'decimal')!.value
    expect(separadorDecimal()).toBe(delDominio)
  })

  /** En es-BO los decimales van con coma; es lo que el usuario debe teclear. */
  it('en el locale del sistema es la coma', () => {
    expect(separadorDecimal()).toBe(',')
  })

  /**
   * No basta con que el separador coincida: lo que se **muestra** tiene que
   * usar el mismo carácter que lo que se **escribe**, o el cartel de ayuda
   * contradice al monto que está tres centímetros más arriba.
   */
  it('formatearMonto usa ese mismo separador', () => {
    const texto = formatearMonto(1234.5)
    expect(texto).toContain(`234${separadorDecimal()}50`)
  })

  it('formatearBytes también', () => {
    expect(formatearBytes(1536)).toBe(`1${separadorDecimal()}5 KB`)
  })
})

describe('bloquearSignoMenos', () => {
  const tecla = (key: string) => {
    const e = new KeyboardEvent('keydown', { key, cancelable: true })
    bloquearSignoMenos(e)
    return e.defaultPrevented
  }

  it('cancela el signo menos, el de la fila de teclas y el del teclado numérico', () => {
    expect(tecla('-')).toBe(true)
    expect(tecla('Subtract')).toBe(true)
  })

  it('no toca ninguna otra tecla', () => {
    const teclas = ['0', '9', ',', '.', 'Backspace', 'Delete', 'Tab', 'ArrowLeft', '+']
    // Se compara la lista de las bloqueadas, y no cada una: así el fallo dice cuál fue.
    expect(teclas.filter(tecla)).toEqual([])
  })
})

/**
 * El backend manda los riesgos en tanto por uno (0,05); en pantalla se muestran como porcentaje, igual que en
 * 4.1. Es lo que evita que "3" tenga que significar "95 %" para quien lee.
 */
describe('formatearFraccionComoPorcentaje', () => {
  it('pasa la fracción a porcentaje, sin ceros de sobra', () => {
    expect(formatearFraccionComoPorcentaje(0.05)).toBe('5 %')
    expect(formatearFraccionComoPorcentaje(0.95)).toBe('95 %')
    expect(formatearFraccionComoPorcentaje(1)).toBe('100 %')
  })

  it('conserva hasta dos decimales, con coma', () => {
    expect(formatearFraccionComoPorcentaje(0.0833)).toBe('8,33 %')
    expect(formatearFraccionComoPorcentaje(0.1667)).toBe('16,67 %')
  })

  /** 1 - 0,05 en coma flotante da 0,95 con basura al final: no debe verse. */
  it('no muestra el ruido del punto flotante', () => {
    expect(formatearFraccionComoPorcentaje(1 - 0.05)).toBe('95 %')
    expect(formatearFraccionComoPorcentaje(1 - 0.0833)).toBe('91,67 %')
  })

  it('un dato que falta se ve como raya, no como NaN', () => {
    expect(formatearFraccionComoPorcentaje(null)).toBe('—')
    expect(formatearFraccionComoPorcentaje(undefined)).toBe('—')
  })
})

describe('formatearFactor', () => {
  it('siempre con dos decimales, como en las tablas publicadas', () => {
    expect(formatearFactor(3)).toBe('3,00')
    expect(formatearFactor(2.31)).toBe('2,31')
    expect(formatearFactor(4.61)).toBe('4,61')
  })

  it('un dato que falta se ve como raya', () => {
    expect(formatearFactor(null)).toBe('—')
  })
})

/** El cronómetro de la espera de la IA (2026-10-02). */
describe('formatearDuracion', () => {
  it('en segundos por debajo del minuto, y en minutos:segundos desde ahí', () => {
    expect(formatearDuracion(0)).toBe('0 s')
    expect(formatearDuracion(42.9)).toBe('42 s')
    expect(formatearDuracion(60)).toBe('1:00')
    expect(formatearDuracion(125)).toBe('2:05')
  })

  it('lo negativo o no numérico cuenta como cero', () => {
    expect(formatearDuracion(-3)).toBe('0 s')
    expect(formatearDuracion(Number.NaN)).toBe('0 s')
  })
})
