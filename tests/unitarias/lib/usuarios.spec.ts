import { describe, expect, it } from 'vitest'
import {
  esUnoMismo,
  motivoBloqueoDesactivar,
  motivoBloqueoEditar,
  motivoBloqueoResetear,
} from '@/lib/usuarios'

/**
 * Reglas de la pantalla de usuarios: cuándo una acción sobre una fila no tiene
 * sentido, y con qué palabras decirlo.
 *
 * Nacieron el 2026-09-04 como parche de UI, cuando el backend efectivamente
 * permitía el auto-bloqueo (verificado contra el backend real: `DELETE
 * /usuarios/{miId}` devolvía 204 y dejaba el sistema sin administrador). Desde
 * el 2026-09-07 el backend responde 409, así que **ya no son la única defensa**;
 * siguen haciendo falta porque ofrecer un botón que siempre va a fallar es peor
 * interfaz que explicar por adelantado por qué no está.
 */

const YO = { id: 1, activo: true, rolSistema: 'ADMINISTRADOR' as const }
const OTRO = { id: 2, activo: true, rolSistema: 'ADMINISTRADOR' as const }

describe('lib/usuarios', () => {
  describe('motivoBloqueoDesactivar', () => {
    it('bloquea desactivar la propia cuenta', () => {
      expect(motivoBloqueoDesactivar(YO, 1)).toMatch(/tu propia cuenta/i)
    })

    /** A otro sí: el que ejecuta la acción sigue activo, no hay lockout. */
    it('permite desactivar a otro usuario', () => {
      expect(motivoBloqueoDesactivar(OTRO, 1)).toBeNull()
    })

    /**
     * Sin sesión cargada todavía no se puede saber si la fila es propia. Se
     * permite en vez de bloquear todo: el caso real es un instante durante la
     * carga, y bloquear dejaría la tabla inutilizable si el perfil fallara.
     */
    it('no bloquea nada si aún no se conoce al usuario actual', () => {
      expect(motivoBloqueoDesactivar(YO, null)).toBeNull()
      expect(motivoBloqueoDesactivar(YO, undefined)).toBeNull()
    })
  })

  describe('motivoBloqueoEditar', () => {
    /**
     * Editar tiene DOS formas de perder el acceso —desmarcar "Activo" o
     * cambiarse el rol a USUARIO—, por eso el formulario bloquea ambos
     * controles con un solo motivo.
     */
    it('bloquea los controles de riesgo en la propia cuenta', () => {
      const motivo = motivoBloqueoEditar(YO, 1)
      expect(motivo).toMatch(/rol de administrador/i)
      expect(motivo).toMatch(/desactivarte/i)
    })

    it('no bloquea nada al editar a otro', () => {
      expect(motivoBloqueoEditar(OTRO, 1)).toBeNull()
    })

    /** El resto de los campos (nombre, correo) se editan igual: no bloquea el formulario entero. */
    it('el bloqueo es un motivo, no una prohibición de editar', () => {
      expect(typeof motivoBloqueoEditar(YO, 1)).toBe('string')
    })
  })

  /**
   * Restablecer la contraseña de alguien. A diferencia de las de arriba, esta
   * regla no espeja solo un guard del backend: el motivo de la cuenta inactiva
   * es criterio de la interfaz, porque el backend sí dejaría hacerlo.
   */
  describe('motivoBloqueoResetear', () => {
    /** El backend responde 409: cerraría la sesión de quien lo pide en el acto. */
    it('bloquea la propia cuenta y remite al perfil', () => {
      expect(motivoBloqueoResetear(YO, 1)).toMatch(/tu propia cuenta/i)
      expect(motivoBloqueoResetear(YO, 1)).toMatch(/perfil/i)
    })

    /**
     * Generarle una contraseña a alguien desactivado produce un secreto inútil:
     * no puede iniciar sesión igual. El texto dice qué hacer primero, no solo
     * que no se puede.
     */
    it('bloquea las cuentas inactivas y dice qué hacer antes', () => {
      expect(motivoBloqueoResetear({ ...OTRO, activo: false }, 1)).toMatch(/reactívalo primero/i)
    })

    it('permite restablecer la de otro usuario activo', () => {
      expect(motivoBloqueoResetear(OTRO, 1)).toBeNull()
    })

    /**
     * `OTRO` es ADMINISTRADOR: el sistema admite varios y ninguno manda sobre
     * otro. La contraparte de esa libertad es que la acción queda registrada y
     * el resto de los administradores recibe un aviso.
     */
    it('permite restablecer la de otro administrador activo', () => {
      expect(OTRO.rolSistema).toBe('ADMINISTRADOR')
      expect(motivoBloqueoResetear(OTRO, 1)).toBeNull()
    })

    /**
     * Sin saber quién soy no se puede bloquear por cuenta propia, pero lo de la
     * cuenta inactiva no depende de eso y sigue valiendo.
     */
    it('sin usuario actual sigue bloqueando por cuenta inactiva', () => {
      expect(motivoBloqueoResetear({ ...OTRO, activo: false }, null)).toMatch(/inactivo/i)
      expect(motivoBloqueoResetear(OTRO, null)).toBeNull()
    })
  })

  describe('esUnoMismo', () => {
    it('reconoce la fila propia', () => {
      expect(esUnoMismo(YO, 1)).toBe(true)
      expect(esUnoMismo(OTRO, 1)).toBe(false)
    })

    it('sin usuario actual, ninguna fila es propia', () => {
      expect(esUnoMismo(YO, null)).toBe(false)
    })
  })
})
