import { describe, expect, it } from 'vitest'
import { loginSchema, registroSchema } from '@/schemas/auth'

/**
 * Validación de los formularios de login y registro (Zod).
 *
 * Valida ANTES de mandar la request: el usuario ve el error al instante y no se
 * gasta un viaje al servidor. El backend igual valida por su cuenta — esto es
 * comodidad, no seguridad.
 *
 * Ojo con una asimetría a propósito: el REGISTRO exige complejidad de
 * contraseña, el LOGIN no. Ver el test correspondiente.
 */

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

    /**
     * El login NO aplica la política de contraseña, y es intencional: hay
     * cuentas creadas antes de que esa regla existiera. Si la exigiera, esos
     * usuarios no podrían entrar nunca más — el formulario les bloquearía su
     * propia contraseña, que en el servidor sigue siendo válida.
     */
    it('no exige complejidad en el login (usuarios existentes)', () => {
      expect(loginSchema.safeParse({ email: 'a@b.co', password: '1' }).success).toBe(true)
    })

    it('rechaza campos vacíos', () => {
      const r = loginSchema.safeParse({ email: '', password: '' })
      expect(r.success).toBe(false)
    })
  })

  /**
   * Política del registro: 8–72 caracteres, al menos una letra y un número.
   * A propósito NO se exigen mayúsculas ni símbolos: NIST 800-63B recomienda
   * priorizar longitud y desaconseja las reglas de composición rígidas, que
   * empujan a la gente hacia contraseñas predecibles del tipo "Password1!".
   *
   * Es espejo exacto de `@PasswordSegura` del backend. El 72 no es arbitrario:
   * es el límite duro de bcrypt.
   */
  describe('registroSchema', () => {
    it('acepta un registro válido', () => {
      expect(registroSchema.safeParse(base).success).toBe(true)
    })

    it('exige al menos 8 caracteres', () => {
      const r = errorDe({ ...base, password: 'ab1', confirmarPassword: 'ab1' }, 'password')
      expect(r).toMatch(/8 caracteres/)
    })

    /** Solo números no alcanza: evita fechas y documentos de identidad como contraseña. */
    it('exige al menos una letra', () => {
      const r = errorDe(
        { ...base, password: '12345678', confirmarPassword: '12345678' },
        'password',
      )
      expect(r).toMatch(/una letra/)
    })

    /** Solo letras tampoco: evita palabras sueltas del diccionario. */
    it('exige al menos un número', () => {
      const r = errorDe(
        { ...base, password: 'abcdefgh', confirmarPassword: 'abcdefgh' },
        'password',
      )
      expect(r).toMatch(/un número/)
    })

    it('rechaza más de 72 caracteres', () => {
      const larga = 'a1'.repeat(40)
      const r = errorDe({ ...base, password: larga, confirmarPassword: larga }, 'password')
      expect(r).toMatch(/72/)
    })

    /**
     * Los bordes exactos: 8 y 72 deben ACEPTARSE. Es el clásico error de "off
     * by one" — un `>` en vez de `>=` rechazaría una contraseña válida y el
     * usuario no entendería por qué.
     */
    it('acepta exactamente 8 y exactamente 72 caracteres', () => {
      const ocho = 'a1234567'
      const setentaYDos = 'a1' + 'b'.repeat(70)
      expect(
        registroSchema.safeParse({ ...base, password: ocho, confirmarPassword: ocho }).success,
      ).toBe(true)
      expect(
        registroSchema.safeParse({
          ...base,
          password: setentaYDos,
          confirmarPassword: setentaYDos,
        }).success,
      ).toBe(true)
    })

    /**
     * El límite de bcrypt son 72 BYTES, no 72 caracteres. Una contraseña de 72
     * caracteres acentuados pesa el doble en UTF-8, y el backend —que valida
     * contando caracteres— la deja pasar y después revienta en el encoder con
     * un 500 (verificado el 2026-09-04). Cortarla acá evita que el usuario vea
     * una pantalla de error genérica en vez de un mensaje.
     */
    it('rechaza 72 caracteres que ocupan más de 72 bytes', () => {
      const acentuada = 'á'.repeat(71) + '1'
      expect(acentuada).toHaveLength(72)
      expect(new TextEncoder().encode(acentuada).length).toBeGreaterThan(72)
      const r = registroSchema.safeParse({
        ...base,
        password: acentuada,
        confirmarPassword: acentuada,
      })
      expect(r.success).toBe(false)
    })

    /** Pero los acentos en una contraseña normal no molestan a nadie. */
    it('acepta acentos mientras quepan en 72 bytes', () => {
      const pw = 'contraseña1'
      expect(
        registroSchema.safeParse({ ...base, password: pw, confirmarPassword: pw }).success,
      ).toBe(true)
    })

    /**
     * "Confirmar contraseña" es puramente del frontend: ese campo ni siquiera
     * viaja al backend. Si esta validación se rompe, alguien puede registrarse
     * con una contraseña con un typo y quedar afuera de su propia cuenta.
     */
    it('exige que las contraseñas coincidan', () => {
      const r = errorDe({ ...base, confirmarPassword: 'otracosa9' }, 'confirmarPassword')
      expect(r).toMatch(/no coinciden/)
    })

    it('valida el formato del correo', () => {
      const r = errorDe({ ...base, email: 'no-es-correo' }, 'email')
      expect(r).toMatch(/inválido/i)
    })

    /** Un nombre de solo espacios no es un nombre: el `trim` corre antes de la validación. */
    it('exige nombre no vacío', () => {
      const r = errorDe({ ...base, nombre: '   ' }, 'nombre')
      expect(r).toBeDefined()
    })

    /** Y lo que se manda al backend ya viene recortado, no con los espacios del usuario. */
    it('recorta espacios del nombre', () => {
      const r = registroSchema.safeParse({ ...base, nombre: '  Ana  ' })
      expect(r.success && r.data.nombre).toBe('Ana')
    })
  })
})
