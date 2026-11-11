import { describe, expect, it } from 'vitest'
import { CRITERIOS_RUBRICA, MAXIMO_CRITERIO, notaDeRubrica } from '@/lib/rubrica'

/** La rúbrica de evaluación del equipo (V73, aprobada por el Dr. Mendoza). */
describe('lib/rubrica', () => {
  it('cuatro criterios de 25 que suman 100', () => {
    expect(CRITERIOS_RUBRICA.map((c) => c.clave)).toEqual(['conocimiento', 'papeles', 'equipo', 'plazos'])
    expect(CRITERIOS_RUBRICA.length * MAXIMO_CRITERIO).toBe(100)
  })

  it('la nota es la suma, a dos decimales, y no hay nota con un criterio vacío', () => {
    expect(notaDeRubrica({ conocimiento: 25, papeles: 20, equipo: 22.5, plazos: 15 })).toBe(82.5)
    expect(notaDeRubrica({ conocimiento: 0.1, papeles: 0.2, equipo: 0, plazos: 0 })).toBe(0.3)
    expect(notaDeRubrica({ conocimiento: 25, papeles: null, equipo: 22.5, plazos: 15 })).toBeNull()
  })
})
