import { computed, toValue, type MaybeRefOrGetter } from 'vue'
import { keepPreviousData, useQuery } from '@tanstack/vue-query'
import { getDashboard, getDashboardGerencial } from '@/api/dashboard'

export function useDashboard() {
  return useQuery({
    queryKey: ['dashboard'],
    queryFn: getDashboard,
  })
}

/** El panel gerencial (solo administradores: `habilitado` evita el 403 para los demás). */
export function useDashboardGerencial(periodo: MaybeRefOrGetter<string | null>, habilitado: MaybeRefOrGetter<boolean>) {
  return useQuery({
    queryKey: computed(() => ['dashboard', 'gerencial', toValue(periodo)]),
    queryFn: () => getDashboardGerencial(toValue(periodo)),
    enabled: computed(() => toValue(habilitado)),
    placeholderData: keepPreviousData,
  })
}
