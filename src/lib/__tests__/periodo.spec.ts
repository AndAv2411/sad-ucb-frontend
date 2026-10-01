import { describe, expect, it } from 'vitest'
import {
  FORMATO_PERIODO,
  aniosDisponibles,
  etiquetaPeriodo,
  partirPeriodo,
  periodoActual,
  unirPeriodo,
} from '@/lib/periodo'

/**
 * Período académico del proyecto (la cohorte: "2026-2").
 *
 * El backend valida el formato con un `@Pattern` y un `CHECK` de columna, y
 * rechaza cualquier otra forma con un 400 — verificado el 2026-09-04, incluso
 * "2026-1 " con un espacio al final falla. Por eso la UI no deja escribirlo:
 * lo arma con estas funciones a partir de dos selectores, y así el valor
 * inválido no se puede ni construir.
 */
describe('lib/periodo', () => {
  describe('FORMATO_PERIODO', () => {
    /** Los mismos casos que probé contra el backend, para que no se separen. */
    it('acepta solo la forma canónica AAAA-N', () => {
      for (const bueno of ['2026-1', '2026-2', '2025-1', '1999-2']) {
        expect(FORMATO_PERIODO.test(bueno)).toBe(true)
      }
      for (const malo of ['2026-I', '1/2026', '2026-3', '26-1', '2026-1 ', '2026', '']) {
        expect(FORMATO_PERIODO.test(malo)).toBe(false)
      }
    })
  })

  describe('partirPeriodo / unirPeriodo', () => {
    it('van y vuelven sin perder nada', () => {
      const partes = partirPeriodo('2026-2')
      expect(partes).toEqual({ anio: 2026, semestre: 2 })
      expect(unirPeriodo(partes!)).toBe('2026-2')
    })

    /**
     * Un proyecto anterior al campo trae `null`, y uno con basura en la base
     * traería texto suelto. En ambos casos hay que devolver `null` en vez de
     * romper: el selector cae al período en curso.
     */
    it('devuelve null ante algo que no es un período', () => {
      expect(partirPeriodo(null)).toBeNull()
      expect(partirPeriodo(undefined)).toBeNull()
      expect(partirPeriodo('')).toBeNull()
      expect(partirPeriodo('semestre 1')).toBeNull()
    })
  })

  describe('periodoActual', () => {
    /**
     * El corte está en julio. Es una aproximación al calendario de la UCB, no
     * una regla del dominio — por eso el usuario siempre puede cambiarlo.
     */
    it('enero a junio es el primer semestre', () => {
      expect(periodoActual(new Date(2026, 0, 15))).toBe('2026-1')
      expect(periodoActual(new Date(2026, 5, 30))).toBe('2026-1')
    })

    it('julio a diciembre es el segundo', () => {
      expect(periodoActual(new Date(2026, 6, 1))).toBe('2026-2')
      expect(periodoActual(new Date(2026, 11, 31))).toBe('2026-2')
    })

    /** Y sea cual sea la fecha, lo que sale tiene que pasar la validación. */
    it('siempre produce un valor que el backend acepta', () => {
      for (let mes = 0; mes < 12; mes++) {
        expect(FORMATO_PERIODO.test(periodoActual(new Date(2026, mes, 15)))).toBe(true)
      }
    })
  })

  describe('etiquetaPeriodo', () => {
    it('formatea legible para los menús', () => {
      expect(etiquetaPeriodo('2026-1')).toBe('2026 · I semestre')
      expect(etiquetaPeriodo('2026-2')).toBe('2026 · II semestre')
    })

    /** Un valor raro se muestra tal cual, en vez de desaparecer del desplegable. */
    it('devuelve el texto original si no es canónico', () => {
      expect(etiquetaPeriodo('loquesea')).toBe('loquesea')
    })
  })

  /** El año anterior (se cargan cosas de la gestión pasada) y el siguiente (en diciembre ya se planifica). */
  it('aniosDisponibles ofrece los cinco anteriores, el actual y los tres siguientes', () => {
    expect(aniosDisponibles(new Date(2026, 8, 4))).toEqual([2021, 2022, 2023, 2024, 2025, 2026, 2027, 2028, 2029])
  })

  it('aniosDisponibles se corre con el calendario', () => {
    expect(aniosDisponibles(new Date(2028, 0, 1))).toEqual([2023, 2024, 2025, 2026, 2027, 2028, 2029, 2030, 2031])
  })
})
