import { computed, toValue, type MaybeRefOrGetter } from 'vue'
import { useMutation, useQuery, useQueryClient } from '@tanstack/vue-query'
import {
  aceptarInvitacion,
  invitarAProyecto,
  listarInvitacionesProyecto,
  listarMisInvitaciones,
  rechazarInvitacion,
  type InvitacionCreate,
} from '@/api/invitaciones'
import { CLAVE_PROYECTOS } from '@/composables/useProyectos'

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
  })
}
