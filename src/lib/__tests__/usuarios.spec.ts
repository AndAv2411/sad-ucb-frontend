import { describe, expect, it } from 'vitest'
import { esUnoMismo, motivoBloqueoDesactivar, motivoBloqueoEditar } from '@/lib/usuarios'

/**
 * Reglas que evitan que un ADMINISTRADOR se deje afuera del sistema.
 *
 * No es una preferencia de diseño: el backend permite el auto-bloqueo y no hay
 * vuelta atrás sin tocar la base de datos. Verificado el 2026-09-04 contra el
 * backend real — `DELETE /usuarios/{miId}` devolvió 204, el token quedó
 * inservible (401) y el login volvió a dar 401. Y el sembrado automático de
 * ADMINISTRADOR no rescata: comprueba `existsByRolSistema`, que no mira `activo`,
 * así que ve la fila desactivada y no crea a nadie.
 *
 * La invariante que sostienen estas funciones: si nadie puede quitarse el
 * acceso a sí mismo, siempre queda al menos un ADMINISTRADOR activo — justamente
 * el que está haciendo el cambio.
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
