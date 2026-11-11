import { describe, expect, it } from 'vitest'
import { evaluacionSchema } from '@/schemas/evaluacion'

/** La evaluación con la rúbrica (V73): cuatro criterios de 0 a 25. */
const base = {
  usuarioId: 7,
  puntajes: { conocimiento: 20, papeles: 20, equipo: 20, plazos: 20 } as Record<string, number | null>,
  comentario: '',
}
const con = (criterio: string, valor: number | null) => ({ ...base, puntajes: { ...base.puntajes, [criterio]: valor } })

describe('schemas/evaluacion', () => {
  it('acepta los extremos de cada criterio', () => {
    expect(evaluacionSchema.safeParse(con('conocimiento', 0)).success).toBe(true)
    expect(evaluacionSchema.safeParse(con('plazos', 25)).success).toBe(true)
  })

  it('rechaza un criterio fuera de 0 a 25, junto a ese criterio', () => {
    expect(evaluacionSchema.safeParse(con('papeles', -1)).success).toBe(false)
    const r = evaluacionSchema.safeParse(con('equipo', 25.01))
    expect(r.success).toBe(false)
    expect(r.error!.issues[0]!.path).toEqual(['puntajes', 'equipo'])
    expect(r.error!.issues[0]!.message).toBe('El puntaje máximo es 25')
  })

  /**
   * La columna es `NUMERIC(4,2)`: un tercer decimal se perdería al guardar y la respuesta del POST igual devuelve lo
   * que se mandó, así que sin esta guarda la pantalla mostraría un puntaje distinto del almacenado.
   */
  it('acepta dos decimales y rechaza tres', () => {
    expect(evaluacionSchema.safeParse(con('conocimiento', 22.55)).success).toBe(true)
    const r = evaluacionSchema.safeParse(con('conocimiento', 22.555))
    expect(r.success).toBe(false)
    expect(r.error!.issues[0]!.message).toContain('decimales')
  })

  it('exige elegir a quién se evalúa', () => {
    expect(evaluacionSchema.safeParse({ ...base, usuarioId: null }).success).toBe(false)
    expect(evaluacionSchema.safeParse({ ...base, usuarioId: 0 }).success).toBe(false)
  })

  it('exige los cuatro criterios: ninguno se deja en blanco', () => {
    expect(evaluacionSchema.safeParse(con('plazos', null)).success).toBe(false)
  })

  it('manda el comentario vacío como null', () => {
    expect(evaluacionSchema.safeParse({ ...base, comentario: '  ' }).data!.comentario).toBeNull()
  })
})
