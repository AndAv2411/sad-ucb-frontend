import { describe, expect, it } from 'vitest'
import { riesgoSchema } from '@/schemas/riesgo'

/** Espejo de `RiesgoRequest` del backend, con el modelo de riesgo de auditoría (2026-09-17). */
const base = {
  descripcion: 'Sobrevaloración de inventario',
  cicloId: null,
  manejoRiesgo: null,
  impacto: null,
  probabilidad: null,
  estrategiaControl: null,
  comentarios: null,
  justificacionNivel: null,
  referenciaNia: null,
  riesgoControl: null,
  riesgoDeteccion: null,
}

describe('riesgoSchema', () => {
  it('acepta un riesgo anotado sin valorar', () => {
    expect(riesgoSchema.safeParse(base).success).toBe(true)
  })

  it('acepta los niveles del enum', () => {
    expect(
      riesgoSchema.safeParse({ ...base, riesgoControl: 'ALTO', riesgoDeteccion: 'BAJO' }).success,
    ).toBe(true)
  })

  /** El vocabulario es ALTO | MODERADO | BAJO: "MEDIO" parece razonable y no existe. */
  it('rechaza un nivel que no está en el enum', () => {
    expect(riesgoSchema.safeParse({ ...base, riesgoControl: 'MEDIO' }).success).toBe(false)
  })

  /** V43 (2026-10-01): por qué ese impacto y esa probabilidad; opcional, con el tope de los textos libres. */
  it('la justificación del nivel es opcional y tiene tope de 5000', () => {
    expect(
      riesgoSchema.safeParse({ ...base, justificacionNivel: 'La cuenta más grande' }).success,
    ).toBe(true)
    expect(riesgoSchema.safeParse({ ...base, justificacionNivel: 'x'.repeat(5001) }).success).toBe(
      false,
    )
  })

  it('sigue exigiendo la descripción y el rango 1–5', () => {
    expect(riesgoSchema.safeParse({ ...base, descripcion: '   ' }).success).toBe(false)
    expect(riesgoSchema.safeParse({ ...base, impacto: 6 }).success).toBe(false)
  })
})
