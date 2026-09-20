import type { RolSistema } from '@/types/domain'

/**
 * Reglas para no quedarse afuera del sistema.
 *
 * El backend **no protege** contra esto (verificado el 2026-09-04):
 * `DELETE /usuarios/{id}` sobre uno mismo devuelve 204, el token muere en el
 * acto y el siguiente login da 401. Peor todavía, el sembrado de ADMINISTRADOR de
 * arranque no rescata la situación: `AdminBootstrapRunner` sale temprano si
 * `existsByRolSistema(ADMINISTRADOR)` —que **no** mira `activo`— encuentra la fila
 * desactivada. O sea que el último ADMINISTRADOR puede dejar el sistema sin
 * administrador de forma permanente, y sin tocar la base no se sale de ahí.
 *
 * Mientras el backend no ponga el guard, estas reglas lo evitan desde la UI.
 * Son **comodidad, no seguridad**: quien llame a la API directamente sigue
 * pudiendo hacerlo. Ver NEXT_STEPS (deuda técnica).
 *
 * Alcanza con impedir que alguien se quite el acceso **a sí mismo**: si un
 * ADMINISTRADOR solo puede desactivar o degradar a otros, siempre queda al menos
 * uno activo — el que está haciendo el cambio.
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

/** `true` si la fila corresponde a la sesión abierta. */
export function esUnoMismo(
  usuario: Pick<UsuarioAfectado, 'id'>,
  idUsuarioActual: number | null | undefined,
): boolean {
  return idUsuarioActual != null && usuario.id === idUsuarioActual
}
