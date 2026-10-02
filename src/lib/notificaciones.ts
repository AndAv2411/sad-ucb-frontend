import type { Notificacion } from '@/api/notificaciones'
import type { Invitacion } from '@/api/invitaciones'

/**
 * Margen para emparejar una notificación con su invitación por fecha. Las dos se
 * crean en la misma transacción (`InvitacionService.crear`), primero la
 * invitación y después el aviso, así que el aviso nunca es anterior; el margen
 * solo cubre un posible ajuste del reloj del servidor.
 *
 * Tiene que ser chico: un aviso viejo del mismo proyecto es anterior a la
 * invitación actual por lo que tardó alguien en rechazar o cancelar y volver a
 * invitar. Con 5 s, una prueba que lo hizo en 1,5 s abría la invitación nueva
 * desde el aviso viejo.
 */
const MARGEN_MS = 1_000

/**
 * La invitación **pendiente** a la que se refiere una notificación, o `null`.
 *
 * Hace falta deducirla porque el aviso de "te invitaron" no trae el id de la
 * invitación: solo `proyectoId`, sin `faseId`. Abrirlo llevaba al detalle del
 * proyecto, y como la persona todavía no es miembro, eso terminaba en un 403.
 *
 * Emparejar por proyecto alcanza porque el backend no admite dos invitaciones
 * pendientes para la misma persona en el mismo proyecto. Lo que sí puede haber
 * son **avisos viejos** del mismo proyecto — de una invitación anterior que se
 * rechazó o se canceló, antes de la actual —; esos se descartan por fecha: un
 * aviso anterior a la invitación pendiente no puede ser de ella.
 */
export function invitacionDeNotificacion(
  n: Notificacion,
  pendientes: readonly Invitacion[] | undefined,
): Invitacion | null {
  if (!n.proyectoId || n.faseId) return null
  const inv = pendientes?.find((i) => i.proyectoId === n.proyectoId)
  if (!inv) return null
  const aviso = Date.parse(n.creadoEn)
  const creada = Date.parse(inv.creadoEn)
  if (Number.isFinite(aviso) && Number.isFinite(creada) && aviso < creada - MARGEN_MS) return null
  return inv
}

/** Una notificación de fase lleva a esa fase; una de proyecto, al proyecto. */
export function destinoNotificacion(n: Notificacion) {
  if (n.proyectoId && n.faseId)
    return { name: 'fase', params: { id: n.proyectoId, faseId: n.faseId } } as const
  if (n.proyectoId) return { name: 'proyecto-detalle', params: { id: n.proyectoId } } as const
  return null
}

/**
 * Las iniciales de un nombre (las dos primeras palabras), para el círculo de quien hizo la acción en una
 * notificación: «Carlos Andrés Mamani» → «CA». Igual que el avatar del encabezado.
 */
export function inicialesDe(nombre: string): string {
  return nombre
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((p) => p[0] ?? '')
    .join('')
    .toUpperCase()
}
