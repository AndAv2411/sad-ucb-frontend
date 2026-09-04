import { describe, expect, it } from 'vitest'
import { loginSchema, registroSchema } from '@/schemas/auth'

/** Extrae el mensaje de error de un campo puntual (o del error raíz, si `campo` es "") . */
function errorDe(data: unknown, campo: string): string | undefined {
  const r = registroSchema.safeParse(data)
  if (r.success) return undefined
  return r.error.issues.find((i) => i.path[0] === campo)?.message
}

const base = {
  nombre: 'Ana Pérez',
  email: 'ana@ucb.edu.bo',
  password: 'abc12345',
  confirmarPassword: 'abc12345',
}

describe('schemas/auth', () => {
  describe('loginSchema', () => {
    it('acepta email y contraseña no vacíos', () => {
      expect(loginSchema.safeParse({ email: 'a@b.co', password: 'x' }).success).toBe(true)
    })

    it('no exige complejidad en el login (usuarios existentes)', () => {
      expect(loginSchema.safeParse({ email: 'a@b.co', password: '1' }).success).toBe(true)
    })

    it('rechaza campos vacíos', () => {
      const r = loginSchema.safeParse({ email: '', password: '' })
      expect(r.success).toBe(false)
    })
  })

  describe('registroSchema', () => {
    it('acepta un registro válido', () => {
      expect(registroSchema.safeParse(base).success).toBe(true)
    })

    it('exige al menos 8 caracteres', () => {
      const r = errorDe({ ...base, password: 'ab1', confirmarPassword: 'ab1' }, 'password')
      expect(r).toMatch(/8 caracteres/)
    })

    it('exige al menos una letra', () => {
      const r = errorDe(
        { ...base, password: '12345678', confirmarPassword: '12345678' },
        'password',
      )
      expect(r).toMatch(/una letra/)
    })

    it('exige al menos un número', () => {
      const r = errorDe(
        { ...base, password: 'abcdefgh', confirmarPassword: 'abcdefgh' },
        'password',
      )
      expect(r).toMatch(/un número/)
    })

    it('rechaza más de 100 caracteres', () => {
      const larga = 'a1'.repeat(60)
      const r = errorDe({ ...base, password: larga, confirmarPassword: larga }, 'password')
      expect(r).toMatch(/100/)
    })

    it('acepta exactamente 8 y exactamente 100 caracteres', () => {
      const ocho = 'a1234567'
      const cien = 'a1' + 'b'.repeat(98)
      expect(
        registroSchema.safeParse({ ...base, password: ocho, confirmarPassword: ocho }).success,
      ).toBe(true)
      expect(
        registroSchema.safeParse({ ...base, password: cien, confirmarPassword: cien }).success,
      ).toBe(true)
    })

    it('exige que las contraseñas coincidan', () => {
      const r = errorDe({ ...base, confirmarPassword: 'otracosa9' }, 'confirmarPassword')
      expect(r).toMatch(/no coinciden/)
    })

    it('valida el formato del correo', () => {
      const r = errorDe({ ...base, email: 'no-es-correo' }, 'email')
      expect(r).toMatch(/inválido/i)
    })

    it('exige nombre no vacío', () => {
      const r = errorDe({ ...base, nombre: '   ' }, 'nombre')
      expect(r).toBeDefined()
    })

    it('recorta espacios del nombre', () => {
      const r = registroSchema.safeParse({ ...base, nombre: '  Ana  ' })
      expect(r.success && r.data.nombre).toBe('Ana')
    })
  })
})
