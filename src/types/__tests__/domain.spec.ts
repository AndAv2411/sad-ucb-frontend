import { describe, it, expect } from 'vitest'
import { CATALOGO_SUBFASES, esOperativo, esRevisor, etiquetaEstadoFase } from '@/types/domain'

describe('dominio SAD-UCB', () => {
  it('tiene las 11 sub-fases del catálogo', () => {
    expect(CATALOGO_SUBFASES).toHaveLength(11)
    expect(CATALOGO_SUBFASES.map((f) => f.codigo)).toEqual([
      '1.1',
      '1.2',
      '2.1',
      '2.2',
      '3.1',
      '3.2',
      '4.1',
      '4.2',
      '4.3',
      '5.1',
      '5.2',
    ])
  })

  it('clasifica revisores y operativos', () => {
    expect(esRevisor('GERENTE')).toBe(true)
    expect(esRevisor('SENIOR')).toBe(false)
    expect(esOperativo('JUNIOR')).toBe(true)
    expect(esOperativo(null)).toBe(false)
  })

  it('mapea null a "Por iniciar"', () => {
    expect(etiquetaEstadoFase(null)).toBe('Por iniciar')
    expect(etiquetaEstadoFase('PREPARADO')).toBe('En revisión')
    expect(etiquetaEstadoFase('APROBADO')).toBe('Aprobado')
  })
})
