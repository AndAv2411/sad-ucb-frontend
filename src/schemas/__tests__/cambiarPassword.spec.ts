import { describe, expect, it } from 'vitest'
import { cambiarPasswordSchema } from '@/schemas/cambiarPassword'

/**
 * Cambio de contraseña propio.
 *
 * La regla de la contraseña nueva se **importa** de `schemas/auth`, no se
 * copia: es el mismo `@PasswordSegura` del backend que ya aplican el registro y
 * el alta de usuarios.
 */
const base = {
  passwordActual: 'inicial123',
  passwordNueva: 'nueva12345',
  confirmarPassword: 'nueva12345',
}

const errorDe = (data: unknown, campo: string) => {
  const r = cambiarPasswordSchema.safeParse(data)
  return r.success ? undefined : r.error.issues.find((i) => i.path[0] === campo)?.message
}

describe('schemas/cambiarPassword', () => {
  it('acepta un cambio válido', () => {
    expect(cambiarPasswordSchema.safeParse(base).success).toBe(true)
  })

  /**
   * La actual NO se valida contra la política: solo que no esté vacía. Una
   * cuenta creada antes de que la regla existiera podría tener una contraseña
   * que hoy no la cumple, y exigirla acá le impediría cambiarla — justo a quien
   * más falta le hace.
   */
  it('no aplica la política a la contraseña actual', () => {
    expect(cambiarPasswordSchema.safeParse({ ...base, passwordActual: 'x' }).success).toBe(true)
    expect(errorDe({ ...base, passwordActual: '' }, 'passwordActual')).toBeDefined()
  })

  it('aplica la política a la nueva', () => {
    expect(
      errorDe(
        { ...base, passwordNueva: 'abcdefgh', confirmarPassword: 'abcdefgh' },
        'passwordNueva',
      ),
    ).toMatch(/un número/)
  })

  it('exige que la repetición coincida', () => {
    expect(errorDe({ ...base, confirmarPassword: 'otracosa9' }, 'confirmarPassword')).toMatch(
      /no coinciden/,
    )
  })

  /**
   * El backend también lo rechaza con 400, pero avisarlo acá evita algo peor
   * que un viaje de más: cambiarla por la misma **igual invalidaría todas las
   * sesiones**, así que el usuario perdería sus sesiones a cambio de nada.
   */
  it('rechaza que la nueva sea igual a la actual', () => {
    const r = errorDe(
      {
        passwordActual: 'misma12345',
        passwordNueva: 'misma12345',
        confirmarPassword: 'misma12345',
      },
      'passwordNueva',
    )
    expect(r).toMatch(/distinta de la actual/)
  })
})
