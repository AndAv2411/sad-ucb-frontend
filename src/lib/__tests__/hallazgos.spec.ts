import { describe, expect, it } from 'vitest'
import { completitudDe, numerosDeHallazgo, titularDe } from '@/lib/hallazgos'
import type { HallazgoCampos } from '@/api/hallazgos'

/** La tarjeta de un hallazgo guardado (2026-10-02). */
const vacio: HallazgoCampos = { condicion: null, criterio: null, causa: null, efecto: null, recomendacion: null }

describe('lib/hallazgos', () => {
  it('el titular es la primera línea de la condición', () => {
    expect(titularDe({ ...vacio, condicion: '  Inventario sin conteo físico.\nDetalle aparte.', causa: 'x' })).toBe(
      'Inventario sin conteo físico.',
    )
  })

  it('sin condición, toma el primer atributo con contenido; y recorta lo largo', () => {
    expect(titularDe({ ...vacio, causa: 'Falta de personal' })).toBe('Falta de personal')
    expect(titularDe(vacio)).toBe('')
    const largo = titularDe({ ...vacio, condicion: 'a'.repeat(300) })
    expect(largo.length).toBe(140)
    expect(largo.endsWith('…')).toBe(true)
  })

  it('cuenta los atributos llenos y dice cuáles faltan', () => {
    expect(completitudDe({ ...vacio, condicion: 'x', criterio: '  ', efecto: 'y' })).toEqual({
      llenos: 2,
      total: 5,
      faltan: ['Criterio', 'Causa', 'Recomendación'],
    })
  })

  it('numera por orden de creación, sin importar el orden de la lista', () => {
    expect([...numerosDeHallazgo([{ id: 9 }, { id: 4 }, { id: 7 }]).entries()]).toEqual([
      [4, 1],
      [7, 2],
      [9, 3],
    ])
  })
})
