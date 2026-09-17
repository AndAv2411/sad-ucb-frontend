import { computed, toValue, type MaybeRefOrGetter } from 'vue'
import { useMutation, useQuery, useQueryClient } from '@tanstack/vue-query'
import {
  aceptarInvitacion,
  cancelarInvitacion,
  invitarAProyecto,
  listarInvitacionesProyecto,
  listarMisInvitaciones,
  rechazarInvitacion,
  type Invitacion,
  type InvitacionCreate,
} from '@/api/invitaciones'
import { CLAVE_PROYECTOS } from '@/composables/useProyectos'
import { mostrarError } from '@/lib/errores'
import { toastExito } from '@/lib/toast'

export const CLAVE_INVITACIONES = ['invitaciones'] as const

/** Mis invitaciones pendientes — la tarjeta accionable del panel. */
export function useMisInvitaciones() {
  return useQuery({
    queryKey: [...CLAVE_INVITACIONES, 'mias'],
    queryFn: listarMisInvitaciones,
  })
}

/** Invitaciones enviadas desde un proyecto, en cualquier estado. */
export function useInvitacionesProyecto(proyectoId: MaybeRefOrGetter<number>) {
  return useQuery({
    queryKey: computed(() => [...CLAVE_INVITACIONES, 'proyecto', toValue(proyectoId)]),
    queryFn: () => listarInvitacionesProyecto(toValue(proyectoId)),
    enabled: computed(() => Number.isInteger(toValue(proyectoId)) && toValue(proyectoId) > 0),
  })
}

export function useInvitar(proyectoId: MaybeRefOrGetter<number>) {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (body: InvitacionCreate) => invitarAProyecto(toValue(proyectoId), body),
    onSuccess: () => qc.invalidateQueries({ queryKey: CLAVE_INVITACIONES }),
  })
}

/**
 * Cancela una invitación pendiente desde el proyecto que la mandó.
 *
 * Solo se invalidan invitaciones: a diferencia de aceptar, cancelar no toca la
 * membresía ni hace aparecer un proyecto nuevo en ningún lado.
 */
export function useCancelarInvitacion() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (id: number) => cancelarInvitacion(id),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: CLAVE_INVITACIONES })
      // La persona invitada la tenía en su bandeja: si está mirando, que se le vaya.
      qc.invalidateQueries({ queryKey: ['notificaciones'] })
    },
  })
}

/**
 * Aceptar o rechazar. Al aceptar se crea la membresía, así que hay que
 * refrescar también proyectos (aparece uno nuevo) y el dashboard.
 */
export function useResponderInvitacion() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: ({ id, aceptar }: { id: number; aceptar: boolean }) =>
      aceptar ? aceptarInvitacion(id) : rechazarInvitacion(id),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: CLAVE_INVITACIONES })
      qc.invalidateQueries({ queryKey: CLAVE_PROYECTOS })
      qc.invalidateQueries({ queryKey: ['dashboard'] })
      qc.invalidateQueries({ queryKey: ['notificaciones'] })
    },
    // Si falló porque ya no estaba pendiente (la cancelaron o se respondió en
    // otra pestaña), refrescar hace que desaparezca en vez de seguir ofreciéndola.
    onError: () => qc.invalidateQueries({ queryKey: CLAVE_INVITACIONES }),
  })
}

/**
 * Aceptar o rechazar con su aviso de resultado. Lo comparten la tarjeta del
 * panel y el diálogo que se abre desde una notificación. Devuelve si salió bien.
 */
export function useResponderInvitacionConAviso() {
  const mutacion = useResponderInvitacion()

  async function responder(invitacion: Invitacion, aceptar: boolean): Promise<boolean> {
    try {
      await mutacion.mutateAsync({ id: invitacion.id, aceptar })
      toastExito(
        aceptar
          ? `Te uniste a "${invitacion.proyectoNombre}".`
          : `Rechazaste la invitación a "${invitacion.proyectoNombre}".`,
        aceptar ? 'Invitación aceptada' : 'Invitación rechazada',
      )
      return true
    } catch (e) {
      mostrarError(e)
      return false
    }
  }

  return { responder, respondiendo: mutacion.isPending }
}
