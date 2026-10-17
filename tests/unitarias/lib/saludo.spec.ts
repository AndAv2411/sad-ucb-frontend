import { describe, expect, it } from 'vitest'
import { fechaLarga, primerNombre, saludoDelPanel, saludoSegunHora } from '@/lib/saludo'

/** El saludo del panel (2026-10-02), con la hora de Bolivia (UTC-4) y no la del navegador. */
describe('lib/saludo', () => {
  it('saluda según la hora de Bolivia', () => {
    expect(saludoSegunHora(new Date('2026-10-02T13:00:00Z'))).toBe('Buenos días') // 09:00 en La Paz
    expect(saludoSegunHora(new Date('2026-10-02T16:00:00Z'))).toBe('Buenas tardes') // 12:00
    expect(saludoSegunHora(new Date('2026-10-02T22:59:00Z'))).toBe('Buenas tardes') // 18:59
    expect(saludoSegunHora(new Date('2026-10-02T23:00:00Z'))).toBe('Buenas noches') // 19:00
    expect(saludoSegunHora(new Date('2026-10-02T07:00:00Z'))).toBe('Buenas noches') // 03:00
    expect(saludoSegunHora(new Date('2026-10-02T09:00:00Z'))).toBe('Buenos días') // 05:00
  })

  it('usa el primer nombre', () => {
    expect(primerNombre('  Ana María Pérez ')).toBe('Ana')
    expect(primerNombre(null)).toBe('')
  })

  /** A las 02:00 UTC del 3 de octubre, en La Paz todavía son las 22:00 del 2. */
  it('la fecha larga es la del día en Bolivia', () => {
    expect(fechaLarga(new Date('2026-10-03T02:00:00Z'))).toMatch(/^viernes,? 2 de octubre$/)
  })

  it('arma el subtítulo del panel, con o sin nombre', () => {
    const tarde = new Date('2026-10-02T20:00:00Z')
    expect(saludoDelPanel('Ana María Pérez', tarde)).toMatch(/^Buenas tardes, Ana · viernes,? 2 de octubre$/)
    expect(saludoDelPanel(undefined, tarde)).toMatch(/^Buenas tardes · viernes/)
  })
})
