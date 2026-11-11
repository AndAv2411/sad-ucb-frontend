import { describe, expect, it } from 'vitest'
import type { FactorFraude } from '@/api/fraude'
import { porGrupo, resumenFraude, riesgoDesdeFactor, yaEnLaMatriz } from '@/lib/fraude'

/** Factores de riesgo de fraude de la NIA 240 en la 4.3 (V72). */
const factor = (codigo: string, grupo: FactorFraude['grupo'], extra: Partial<FactorFraude> = {}): FactorFraude => ({
  codigo,
  grupo,
  grupoNombre: { INCENTIVOS: 'Incentivos o presiones', OPORTUNIDADES: 'Oportunidades', ACTITUDES: 'Actitudes o racionalizaciones' }[grupo],
  texto: `Texto de ${codigo}.`,
  respuesta: null,
  observacion: null,
  ...extra,
})

describe('lib/fraude', () => {
  it('agrupa en el orden del catálogo, con el nombre de cada grupo', () => {
    const grupos = porGrupo([factor('I1', 'INCENTIVOS'), factor('I2', 'INCENTIVOS'), factor('O1', 'OPORTUNIDADES'), factor('A1', 'ACTITUDES')])
    expect(grupos.map((g) => [g.grupo, g.nombre, g.factores.length])).toEqual([
      ['INCENTIVOS', 'Incentivos o presiones', 2],
      ['OPORTUNIDADES', 'Oportunidades', 1],
      ['ACTITUDES', 'Actitudes o racionalizaciones', 1],
    ])
  })

  it('cuenta los respondidos y los presentes', () => {
    expect(resumenFraude([{ respuesta: 'SI' }, { respuesta: 'NO' }, { respuesta: 'NO_APLICA' }, { respuesta: null }])).toEqual({
      respondidos: 3,
      presentes: 1,
      total: 4,
    })
  })

  it('el riesgo de un factor lleva su texto, la observación y la NIA 240, sin valorar', () => {
    const r = riesgoDesdeFactor({ texto: 'Hay presión de los bancos.', observacion: '  Préstamo con metas.  ' })
    expect(r.descripcion).toBe('Riesgo de fraude (NIA 240): Hay presión de los bancos. Préstamo con metas.')
    expect(r.referenciaNia).toBe('NIA 240')
    expect([r.impacto, r.probabilidad, r.cicloId, r.riesgoControl]).toEqual([null, null, null, null])
    expect(riesgoDesdeFactor({ texto: 'Sin nada más.', observacion: '   ' }).descripcion).toBe(
      'Riesgo de fraude (NIA 240): Sin nada más.',
    )
  })

  it('reconoce el riesgo ya registrado aunque después se haya editado la observación', () => {
    const riesgos = [{ descripcion: 'Riesgo de fraude (NIA 240): Hay presión de los bancos. Otra observación' }]
    expect(yaEnLaMatriz({ texto: 'Hay presión de los bancos.' }, riesgos)).toBe(true)
    expect(yaEnLaMatriz({ texto: 'Hay efectivo fácil de sustraer.' }, riesgos)).toBe(false)
  })
})
