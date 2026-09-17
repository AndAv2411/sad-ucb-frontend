import { describe, expect, it } from 'vitest'
import { faseVecinas } from '@/lib/fases'
import type { FaseIndice, FaseResumen } from '@/api/fases'

/** Botones para pasar de una sub-fase a la anterior o la siguiente (2026-09-16). */
function sub(id: number, codigo: string, orden: number): FaseResumen {
  return { id, codigo, nombre: `Sub-fase ${codigo}`, fasePadre: Number(codigo[0]), orden, estado: null }
}

// Desordenado a propósito: el orden lo da `orden`, no la posición en la respuesta.
const INDICE: FaseIndice[] = [
  { fasePadre: 2, nombreFasePadre: 'Alcance', progresoPorcentaje: 0, fases: [sub(22, '2.2', 4), sub(21, '2.1', 3)] },
  { fasePadre: 1, nombreFasePadre: 'Conocimiento', progresoPorcentaje: 0, fases: [sub(11, '1.1', 1), sub(12, '1.2', 2)] },
  { fasePadre: 3, nombreFasePadre: 'Control interno', progresoPorcentaje: 0, fases: [sub(31, '3.1', 5)] },
]

describe('faseVecinas', () => {
  it('en el medio devuelve la anterior y la siguiente', () => {
    const v = faseVecinas(INDICE, 21)
    expect(v.anterior?.codigo).toBe('1.2')
    expect(v.siguiente?.codigo).toBe('2.2')
  })

  it('cruza de una fase padre a la siguiente', () => {
    expect(faseVecinas(INDICE, 22).siguiente?.codigo).toBe('3.1')
    expect(faseVecinas(INDICE, 31).anterior?.codigo).toBe('2.2')
  })

  it('en los extremos no hay anterior o siguiente', () => {
    expect(faseVecinas(INDICE, 11).anterior).toBeNull()
    expect(faseVecinas(INDICE, 31).siguiente).toBeNull()
  })

  it('sin índice todavía, o con una fase que no está, no ofrece nada', () => {
    expect(faseVecinas(undefined, 21)).toEqual({ anterior: null, siguiente: null })
    expect(faseVecinas(INDICE, 999)).toEqual({ anterior: null, siguiente: null })
  })
})
