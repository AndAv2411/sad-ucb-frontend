import { computed, ref, watch } from 'vue'
import { useRouter } from 'vue-router'
import { useMutation, useQuery, useQueryClient } from '@tanstack/vue-query'
import { listarNotificaciones, marcarLeida, type Notificacion } from '@/api/notificaciones'
import { getDashboard } from '@/api/dashboard'
import { listarMisInvitaciones, type Invitacion } from '@/api/invitaciones'
import { CLAVE_INVITACIONES, useMisInvitaciones } from '@/composables/useInvitaciones'
import { CLAVE_PROYECTOS } from '@/composables/useProyectos'
import { destinoNotificacion, invitacionDeNotificacion } from '@/lib/notificaciones'
import { toastInfo } from '@/lib/toast'
import type { PageQuery } from '@/types/api'

const KEY = ['notificaciones'] as const

export function useNotificaciones(query: PageQuery = {}) {
  return useQuery({
    queryKey: [...KEY, query],
    queryFn: () => listarNotificaciones(query),
  })
}

/**
 * Contador de no leídas. Reusa la query `['dashboard']` (mismo queryKey que
 * `useDashboard`), que ya trae `notificacionesNoLeidas` — TanStack Query dedupe.
 */
export function useContadorNoLeidas() {
  const q = useQuery({ queryKey: ['dashboard'], queryFn: getDashboard })
  return computed(() => q.data.value?.notificacionesNoLeidas ?? 0)
}

/**
 * Avisa cuando llega una notificación nueva (2026-10-02): la campana se sacude. Cuenta como «nueva» que el contador
 * **del servidor** suba respecto de su lectura anterior; la primera lectura no cuenta —si no, se sacudiría en cada
 * carga de página— ni tampoco que baje al leer una.
 */
export function useAlLlegarNotificacion(alLlegar: () => void) {
  const q = useQuery({ queryKey: ['dashboard'], queryFn: getDashboard })
  let anterior: number | null = null
  watch(
    () => q.data.value?.notificacionesNoLeidas,
    (n) => {
      if (n == null) return
      if (anterior != null && n > anterior) alLlegar()
      anterior = n
    },
    { immediate: true },
  )
}

export function useMarcarLeida() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: marcarLeida,
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: KEY })
      qc.invalidateQueries({ queryKey: ['dashboard'] })
    },
  })
}

/**
 * Qué pasa al abrir una notificación. Lo comparten la página de notificaciones
 * y la vista previa del panel.
 *
 * Abrirla cuenta como leerla (GUIA_FRONTEND.md, Figura 15). Después, tres casos:
 *
 * - **Invitación pendiente**: no se navega — el proyecto todavía no es tuyo y
 *   su detalle da 403 (bug reportado el 2026-09-16). Se ofrece responderla en
 *   un diálogo (`invitacionAbierta`).
 * - **Proyecto que ya no se puede leer** (invitación ya respondida o cancelada,
 *   o un proyecto del que saliste): tampoco se navega, por el mismo 403; se
 *   explica con un aviso. Se sabe por la query del nombre del proyecto, que la
 *   lista ya pidió para mostrarlo.
 * - El resto lleva a la fase o al proyecto, como siempre.
 */
export function useAbrirNotificacion() {
  const router = useRouter()
  const qc = useQueryClient()
  const marcar = useMarcarLeida()
  const invitaciones = useMisInvitaciones()
  const invitacionAbierta = ref<Invitacion | null>(null)

  /** Para mostrar el nombre del proyecto al que invitan, que sin ser miembro no se puede leer. */
  function invitacionDe(n: Notificacion): Invitacion | null {
    return invitacionDeNotificacion(n, invitaciones.data.value)
  }

  async function abrir(n: Notificacion) {
    if (!n.leido) marcar.mutate(n.id)
    const destino = destinoNotificacion(n)
    if (!destino) return

    if (!n.faseId) {
      // Si la lista de invitaciones todavía no llegó, se espera: sin ella, una
      // invitación pendiente se confundiría con una respondida.
      const pendientes = await qc
        .ensureQueryData({ queryKey: [...CLAVE_INVITACIONES, 'mias'], queryFn: listarMisInvitaciones })
        .catch(() => undefined)
      const invitacion = invitacionDeNotificacion(n, pendientes)
      if (invitacion) {
        invitacionAbierta.value = invitacion
        return
      }
    }

    if (qc.getQueryState([...CLAVE_PROYECTOS, n.proyectoId])?.status === 'error') {
      toastInfo(
        n.faseId
          ? 'Ya no tienes acceso a este proyecto.'
          : 'Esta invitación ya no está pendiente y no tienes acceso al proyecto.',
        'Sin acceso',
      )
      return
    }

    router.push(destino)
  }

  return { abrir, invitacionDe, invitacionAbierta, marcar }
}
