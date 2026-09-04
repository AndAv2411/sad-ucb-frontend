import { describe, expect, it } from 'vitest'
import { aFechaIso, formatearFecha, formatearFechaHora } from '@/lib/fecha'

describe('lib/fecha', () => {
  describe('formatearFecha', () => {
    it('formatea un ISO UTC a dd/mm/aaaa en hora de Bolivia', () => {
      // 2026-09-03T02:00:00Z → 2026-09-02 22:00 en La Paz (UTC-4)
      expect(formatearFecha('2026-09-03T02:00:00Z')).toBe('02/09/2026')
    })

    it('formatea una fecha del mismo día sin cruce de zona', () => {
      expect(formatearFecha('2026-01-15T12:00:00Z')).toBe('15/01/2026')
    })

    it('devuelve "—" para null, undefined o vacío', () => {
      expect(formatearFecha(null)).toBe('—')
      expect(formatearFecha(undefined)).toBe('—')
      expect(formatearFecha('')).toBe('—')
    })

    it('devuelve "—" para una fecha inválida', () => {
      expect(formatearFecha('no-es-fecha')).toBe('—')
    })
  })

  describe('formatearFechaHora', () => {
    it('incluye hora y minutos en zona de Bolivia', () => {
      const salida = formatearFechaHora('2026-09-03T15:30:00Z')
      expect(salida).toContain('03/09/2026')
      expect(salida).toMatch(/11:30/) // 15:30Z - 4h
    })

    it('devuelve "—" para valores nulos', () => {
      expect(formatearFechaHora(null)).toBe('—')
    })
  })

  describe('aFechaIso', () => {
    it('convierte un Date a "aaaa-mm-dd" con ceros a la izquierda', () => {
      expect(aFechaIso(new Date(2026, 0, 5))).toBe('2026-01-05')
      expect(aFechaIso(new Date(2026, 11, 31))).toBe('2026-12-31')
    })

    it('devuelve null para null o Date inválido', () => {
      expect(aFechaIso(null)).toBeNull()
      expect(aFechaIso(new Date('x'))).toBeNull()
    })
  })
})
