import { describe, it, expect } from 'vitest'
import {
  CATALOGO_SUBFASES,
  ETIQUETA_ESTADO_PROYECTO,
  ETIQUETA_ENTREGABLE,
  FASES_PADRE,
  MAX_EVIDENCIA_BYTES,
  MIME_EVIDENCIA,
  ROLES_OPERATIVO,
  ROLES_REVISOR,
  esOperativo,
  esRevisor,
  etiquetaEstadoFase,
} from '@/types/domain'

describe('dominio SAD-UCB', () => {
  it('tiene las 11 sub-fases del catálogo en orden', () => {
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
    expect(CATALOGO_SUBFASES.map((f) => f.orden)).toEqual([...Array(11)].map((_, i) => i + 1))
  })

  it('cada sub-fase pertenece a una de las 5 fases padre conocidas', () => {
    for (const f of CATALOGO_SUBFASES) {
      expect(FASES_PADRE[f.fasePadre]).toBeDefined()
    }
  })

  it('clasifica revisores y operativos', () => {
    expect(esRevisor('GERENTE')).toBe(true)
    expect(esRevisor('SUPERVISOR')).toBe(true)
    expect(esRevisor('SENIOR')).toBe(false)
    expect(esRevisor(null)).toBe(false)
    expect(esOperativo('JUNIOR')).toBe(true)
    expect(esOperativo('SENIOR')).toBe(true)
    expect(esOperativo('GERENTE')).toBe(false)
    expect(esOperativo(undefined)).toBe(false)
  })

  it('los grupos de rol no se solapan y cubren los 4 roles', () => {
    expect([...ROLES_REVISOR, ...ROLES_OPERATIVO].sort()).toEqual([
      'GERENTE',
      'JUNIOR',
      'SENIOR',
      'SUPERVISOR',
    ])
    expect(ROLES_REVISOR.some((r) => ROLES_OPERATIVO.includes(r))).toBe(false)
  })

  it('mapea los estados de fase a etiqueta de UI', () => {
    expect(etiquetaEstadoFase(null)).toBe('Por iniciar')
    expect(etiquetaEstadoFase('PREPARADO')).toBe('En revisión')
    expect(etiquetaEstadoFase('APROBADO')).toBe('Aprobado')
    expect(etiquetaEstadoFase('OBSERVADO')).toBe('Observado')
  })

  it('tiene etiqueta para los 4 estados de proyecto y 3 entregables', () => {
    expect(Object.keys(ETIQUETA_ESTADO_PROYECTO)).toEqual([
      'POR_INICIAR',
      'EN_PROCESO',
      'EN_REVISION',
      'TERMINADO',
    ])
    expect(Object.keys(ETIQUETA_ENTREGABLE)).toEqual([
      'DICTAMEN',
      'CARTA_CONTROL_INTERNO',
      'INFORME_FISCAL',
    ])
  })

  it('la whitelist de MIME y el límite de tamaño son coherentes', () => {
    expect(MIME_EVIDENCIA).toContain('application/pdf')
    expect(MIME_EVIDENCIA).toContain('image/png')
    expect(MAX_EVIDENCIA_BYTES).toBe(25 * 1024 * 1024)
  })
})
