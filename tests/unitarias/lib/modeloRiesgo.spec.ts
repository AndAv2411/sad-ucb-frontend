import { describe, expect, it } from 'vitest'
import {
  deteccionSugerida,
  incorreccionMaterial,
  resumenIncorreccionMaterial,
  riesgoInherente,
} from '@/lib/riesgo'
import type { NivelRiesgo } from '@/types/domain'

/**
 * El modelo de riesgo de auditoría de la 4.3 (2026-09-17).
 *
 * Los mismos nueve pares están pinchados en `ModeloRiesgoAuditoriaTest.java` del backend, que tiene
 * su propia copia de la tabla porque genera el documento del MPA: si una cambia sin la otra, falla
 * una de las dos suites.
 */
describe('riesgoInherente', () => {
  it('es la banda de impacto × probabilidad', () => {
    expect(riesgoInherente(1, 1)).toBe('BAJO')
    expect(riesgoInherente(5, 1)).toBe('BAJO')
    expect(riesgoInherente(3, 2)).toBe('MODERADO')
    expect(riesgoInherente(4, 3)).toBe('MODERADO')
    expect(riesgoInherente(5, 3)).toBe('ALTO')
    expect(riesgoInherente(5, 5)).toBe('ALTO')
  })

  it('sin puntuar no hay nivel que inventar', () => {
    expect(riesgoInherente(null, 3)).toBeNull()
    expect(riesgoInherente(3, null)).toBeNull()
    expect(riesgoInherente(null, null)).toBeNull()
  })
})

describe('incorreccionMaterial', () => {
  it('cubre los nueve casos de la matriz', () => {
    expect(incorreccionMaterial('ALTO', 'ALTO')).toBe('ALTO')
    expect(incorreccionMaterial('ALTO', 'MODERADO')).toBe('ALTO')
    expect(incorreccionMaterial('ALTO', 'BAJO')).toBe('MODERADO')
    expect(incorreccionMaterial('MODERADO', 'ALTO')).toBe('ALTO')
    expect(incorreccionMaterial('MODERADO', 'MODERADO')).toBe('MODERADO')
    expect(incorreccionMaterial('MODERADO', 'BAJO')).toBe('MODERADO')
    expect(incorreccionMaterial('BAJO', 'ALTO')).toBe('MODERADO')
    expect(incorreccionMaterial('BAJO', 'MODERADO')).toBe('MODERADO')
    expect(incorreccionMaterial('BAJO', 'BAJO')).toBe('BAJO')
  })

  /** El control no elimina el riesgo inherente (NIA 315): baja un escalón, no dos. */
  it('un control fuerte no anula un riesgo inherente alto', () => {
    expect(incorreccionMaterial('ALTO', 'BAJO')).not.toBe('BAJO')
  })

  it('es simétrica: inherente y control pesan igual', () => {
    const niveles: NivelRiesgo[] = ['ALTO', 'MODERADO', 'BAJO']
    for (const a of niveles)
      for (const b of niveles)
        expect(incorreccionMaterial(a, b)).toBe(incorreccionMaterial(b, a))
  })

  it('sin alguno de los dos componentes no hay nivel', () => {
    expect(incorreccionMaterial(null, 'ALTO')).toBeNull()
    expect(incorreccionMaterial('ALTO', null)).toBeNull()
  })
})

describe('deteccionSugerida', () => {
  it('es el inverso: a mayor incorrección material, menos detección aceptable', () => {
    expect(deteccionSugerida('ALTO')).toBe('BAJO')
    expect(deteccionSugerida('MODERADO')).toBe('MODERADO')
    expect(deteccionSugerida('BAJO')).toBe('ALTO')
    expect(deteccionSugerida(null)).toBeNull()
  })
})

describe('resumenIncorreccionMaterial', () => {
  const riesgo = (impacto: number | null, probabilidad: number | null, control: NivelRiesgo | null) => ({
    impacto,
    probabilidad,
    riesgoControl: control,
  })

  it('sin riesgos no sugiere nada', () => {
    expect(resumenIncorreccionMaterial([])).toMatchObject({ sugerido: null, valorados: 0 })
  })

  it('cuenta por nivel y deja aparte los que no están valorados', () => {
    const r = resumenIncorreccionMaterial([
      riesgo(5, 5, 'ALTO'), // ALTO
      riesgo(2, 2, 'BAJO'), // BAJO
      riesgo(3, 3, null), // sin valorar: falta el control
      riesgo(null, null, 'ALTO'), // sin valorar: falta puntuar
    ])
    expect(r.conteo).toEqual({ ALTO: 1, MODERADO: 0, BAJO: 1 })
    expect(r.valorados).toBe(2)
    expect(r.sinValorar).toBe(2)
  })

  /** Un solo riesgo alto ya obliga a más alcance: promediarlo con los bajos lo escondería. */
  it('sugiere el nivel más alto presente, no el más frecuente', () => {
    const r = resumenIncorreccionMaterial([
      riesgo(5, 5, 'ALTO'),
      riesgo(1, 1, 'BAJO'),
      riesgo(1, 1, 'BAJO'),
      riesgo(1, 1, 'BAJO'),
    ])
    expect(r.sugerido).toBe('ALTO')
  })

  it('no toca la lista que recibe (viene de la caché de queries)', () => {
    const riesgos = [riesgo(5, 5, 'ALTO'), riesgo(1, 1, 'BAJO')]
    const copia = JSON.parse(JSON.stringify(riesgos))
    resumenIncorreccionMaterial(riesgos)
    expect(riesgos).toEqual(copia)
  })
})
