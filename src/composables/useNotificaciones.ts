import { computed } from 'vue'
import { useMutation, useQuery, useQueryClient } from '@tanstack/vue-query'
import { listarNotificaciones, marcarLeida } from '@/api/notificaciones'
import { getDashboard } from '@/api/dashboard'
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
