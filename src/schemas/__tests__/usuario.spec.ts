import { describe, expect, it } from 'vitest'
import { usuarioCrearSchema, usuarioEditarSchema, ROLES_SISTEMA } from '@/schemas/usuario'

/**
 * Validación del alta y la edición de usuarios (Figura 27).
 *
 * La asimetría entre los dos esquemas es intencional y refleja el backend: la
 * contraseña se fija SOLO al crear (`UsuarioCreateRequest`); `UsuarioUpdateRequest`
 * no la incluye, porque no hay forma de cambiar la contraseña de otro usuario.
 */

const ALTA = {
  nombre: 'Ana Pérez',
  email: 'ana@ucb.edu.bo',
  password: 'prueba123',
  rolSistema: 'USUARIO' as const,
}

const EDICION = {
  nombre: 'Ana Pérez',
  email: 'ana@ucb.edu.bo',
  rolSistema: 'ADMINISTRADOR' as const,
  activo: true,
}

function errorDe(schema: typeof usuarioCrearSchema, data: unknown, campo: string) {
  const r = schema.safeParse(data)
  return r.success ? undefined : r.error.issues.find((i) => i.path[0] === campo)?.message
}

describe('schemas/usuario', () => {
  describe('usuarioCrearSchema', () => {
    it('acepta un alta válida', () => {
      expect(usuarioCrearSchema.safeParse(ALTA).success).toBe(true)
    })

    /**
     * La regla de contraseña se IMPORTA de `schemas/auth`, no se copia. Este
     * test es el que avisa si alguien la duplica y las dos versiones divergen:
     * el alta por ADMINISTRADOR y el registro público pegan contra el mismo
     * `@PasswordSegura` del backend.
     */
    it('aplica la misma política de contraseña que el registro público', () => {
      expect(errorDe(usuarioCrearSchema, { ...ALTA, password: 'abcdefgh' }, 'password')).toMatch(
        /un número/,
      )
      expect(errorDe(usuarioCrearSchema, { ...ALTA, password: '12345678' }, 'password')).toMatch(
        /una letra/,
      )
      expect(errorDe(usuarioCrearSchema, { ...ALTA, password: 'ab1' }, 'password')).toMatch(/8/)
    })

    it('exige un rol de sistema válido', () => {
      expect(
        errorDe(usuarioCrearSchema, { ...ALTA, rolSistema: 'GERENTE' }, 'rolSistema'),
      ).toBeDefined()
    })

    it('valida el correo y recorta el nombre', () => {
      expect(errorDe(usuarioCrearSchema, { ...ALTA, email: 'no-es-correo' }, 'email')).toMatch(
        /inválido/i,
      )
      const r = usuarioCrearSchema.safeParse({ ...ALTA, nombre: '  Ana  ' })
      expect(r.success && r.data.nombre).toBe('Ana')
    })

    it('rechaza un nombre de solo espacios', () => {
      expect(errorDe(usuarioCrearSchema, { ...ALTA, nombre: '   ' }, 'nombre')).toBeDefined()
    })
  })

  describe('usuarioEditarSchema', () => {
    it('acepta una edición válida', () => {
      expect(usuarioEditarSchema.safeParse(EDICION).success).toBe(true)
    })

    /**
     * `activo` es obligatorio, no opcional: el `PUT` del backend reemplaza los
     * cuatro campos juntos, así que omitirlo desactivaría al usuario sin querer.
     */
    it('exige activo explícito (el PUT reemplaza todo, no es un PATCH)', () => {
      const { activo: _omitido, ...sinActivo } = EDICION
      expect(usuarioEditarSchema.safeParse(sinActivo).success).toBe(false)
    })

    /** Y no acepta contraseña: no es parte del contrato de edición. */
    it('ignora cualquier contraseña que se cuele', () => {
      const r = usuarioEditarSchema.safeParse({ ...EDICION, password: 'loquesea1' })
      expect(r.success && 'password' in r.data).toBe(false)
    })
  })

  /** Las opciones del Select deben cubrir exactamente los dos roles de sistema. */
  it('ROLES_SISTEMA ofrece los dos roles reales', () => {
    expect(ROLES_SISTEMA.map((r) => r.valor).sort()).toEqual(['ADMINISTRADOR', 'USUARIO'])
  })
})
