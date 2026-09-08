import { describe, expect, it } from 'vitest'
import { evaluacionSchema } from '@/schemas/evaluacion'

const base = { usuarioId: 7, nota: 80, comentario: '' }

describe('schemas/evaluacion', () => {
  it('acepta los extremos del rango', () => {
    expect(evaluacionSchema.safeParse({ ...base, nota: 0 }).success).toBe(true)
    expect(evaluacionSchema.safeParse({ ...base, nota: 100 }).success).toBe(true)
  })

  it('rechaza fuera del rango 0–100', () => {
    expect(evaluacionSchema.safeParse({ ...base, nota: -1 }).success).toBe(false)
    expect(evaluacionSchema.safeParse({ ...base, nota: 100.01 }).success).toBe(false)
  })

  /**
   * La columna es `NUMERIC(5,2)`: un tercer decimal se pierde al guardar y la
   * respuesta del POST igual devuelve lo que se mandó, así que sin esta guarda
   * la pantalla mostraría una nota distinta de la almacenada.
   */
  it('acepta dos decimales y rechaza tres', () => {
    expect(evaluacionSchema.safeParse({ ...base, nota: 85.55 }).success).toBe(true)
    expect(evaluacionSchema.safeParse({ ...base, nota: 99.99 }).success).toBe(true)
    const r = evaluacionSchema.safeParse({ ...base, nota: 85.555 })
    expect(r.success).toBe(false)
    expect(r.error!.issues[0]!.message).toContain('decimales')
  })

  it('exige elegir a quién se evalúa', () => {
    expect(evaluacionSchema.safeParse({ ...base, usuarioId: null }).success).toBe(false)
    expect(evaluacionSchema.safeParse({ ...base, usuarioId: 0 }).success).toBe(false)
  })

  it('exige una nota: no vale dejarla en blanco', () => {
    expect(evaluacionSchema.safeParse({ ...base, nota: null }).success).toBe(false)
  })

  it('manda el comentario vacío como null', () => {
    expect(evaluacionSchema.safeParse({ ...base, comentario: '  ' }).data!.comentario).toBeNull()
  })
})
