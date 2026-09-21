import type { RolSistema } from '@/types/domain'

/**
 * Reglas de la pantalla de usuarios: cuándo una acción sobre una fila no tiene
 * sentido, y con qué palabras decirlo.
 *
 * **Historia, porque cambió:** estas reglas nacieron el 2026-09-04 como parche
 * de UI, cuando el backend efectivamente no protegía contra el auto-bloqueo
 * (`DELETE /usuarios/{id}` sobre uno mismo devolvía 204 y dejaba el sistema sin
 * administrador). Desde el 2026-09-07 sí protege: esos tres casos responden 409
 * (`AutoBloqueoAdministradorException`). Así que **ya no son la única defensa**
 * —el texto que decía "comodidad, no seguridad" quedó viejo—, pero siguen
 * haciendo falta: ofrecer un botón que siempre va a fallar es peor interfaz que
 * explicar por adelantado por qué no está disponible.
 *
 * No todas espejan un guard del backend. `motivoBloqueoResetear` bloquea además
 * las cuentas inactivas, que el backend sí permite restablecer: generarle una
 * contraseña a alguien que no puede iniciar sesión produce un secreto inútil.
 * Eso es criterio de la interfaz, no una regla de seguridad.
 */

/** Cuenta que se está por modificar, en lo mínimo que hace falta para decidir. */
export interface UsuarioAfectado {
  id: number
  activo: boolean
  rolSistema: RolSistema
}

/**
 * Motivo por el que una acción sobre esta cuenta está bloqueada, o `null` si se
 * permite. El texto se muestra tal cual al usuario, así que explica la
 * consecuencia en vez de limitarse a decir "no permitido".
 */
export function motivoBloqueoDesactivar(
  usuario: Pick<UsuarioAfectado, 'id'>,
  idUsuarioActual: number | null | undefined,
): string | null {
  if (idUsuarioActual != null && usuario.id === idUsuarioActual) {
    return 'No puedes desactivar tu propia cuenta: perderías el acceso al sistema de inmediato.'
  }
  return null
}

/**
 * Igual que la anterior, pero para el formulario de edición: ahí el acceso se
 * puede perder de dos maneras distintas —desmarcando "Activo" o cambiando el
 * propio rol a `USUARIO`—, y las dos terminan en el mismo lugar.
 */
export function motivoBloqueoEditar(
  usuario: Pick<UsuarioAfectado, 'id'>,
  idUsuarioActual: number | null | undefined,
): string | null {
  if (idUsuarioActual != null && usuario.id === idUsuarioActual) {
    return 'Es tu propia cuenta: no puedes quitarte el rol de administrador ni desactivarte, porque perderías el acceso al sistema.'
  }
  return null
}

/**
 * Restablecer la contraseña de alguien. Dos motivos para no ofrecerlo:
 *
 * - **La cuenta propia.** El backend responde 409: la acción cerraría la sesión
 *   de quien la pide en el mismo request que le devuelve la contraseña.
 * - **Una cuenta inactiva.** Acá el backend *sí* deja, pero no serviría de
 *   nada: un usuario desactivado no puede iniciar sesión, así que la
 *   contraseña generada nacería inútil y el diálogo pediría guardar un secreto
 *   que no abre nada.
 */
export function motivoBloqueoResetear(
  usuario: Pick<UsuarioAfectado, 'id' | 'activo'>,
  idUsuarioActual: number | null | undefined,
): string | null {
  if (idUsuarioActual != null && usuario.id === idUsuarioActual) {
    return 'Es tu propia cuenta: cámbiala desde tu perfil, así no pierdes la sesión.'
  }
  if (!usuario.activo) {
    return 'Está inactivo: reactívalo primero, o no podrá usar la contraseña nueva.'
  }
  return null
}

/** `true` si la fila corresponde a la sesión abierta. */
export function esUnoMismo(
  usuario: Pick<UsuarioAfectado, 'id'>,
  idUsuarioActual: number | null | undefined,
): boolean {
  return idUsuarioActual != null && usuario.id === idUsuarioActual
}
