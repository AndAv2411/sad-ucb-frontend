import type { Evidencia } from '@/api/evidencias'

/**
 * Solo quien subió un archivo puede borrarlo (pedido del usuario, 2026-09-22).
 *
 * Antes cualquier miembro del proyecto podía borrar lo que hubiera subido otro
 * — el botón de eliminar se mostraba igual para todos. El backend ya lo
 * rechaza con 403 (`ProyectoSecurity.esAutorDeEvidencia`), pero mostrar el
 * botón para después rechazarlo es peor experiencia que no mostrarlo: cada
 * lista de archivos usa esto para decidir si pinta el ícono de borrar.
 *
 * `usuarioId` puede venir `null` mientras el perfil todavía no cargó
 * (`useAuthStore().usuario` arranca en `null`) — en ese instante no se es
 * autor de nada, así que el botón no aparece hasta que se sepa quién sos.
 */
export function esAutorDeEvidencia(
  evidencia: Pick<Evidencia, 'subidoPor'>,
  usuarioId: number | null | undefined,
): boolean {
  return usuarioId != null && evidencia.subidoPor === usuarioId
}
