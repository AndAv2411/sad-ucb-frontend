import { computed, toValue, type MaybeRefOrGetter } from 'vue'
import { useMutation, useQuery, useQueryClient } from '@tanstack/vue-query'
import { getTiempoRecurso, guardarTiempoRecurso, type TiempoRecurso } from '@/api/tiempoRecurso'

export const CLAVE_TIEMPO_RECURSO = ['tiempo-recurso'] as const

export function useTiempoRecurso(faseId: MaybeRefOrGetter<number>) {
  return useQuery({
    queryKey: computed(() => [...CLAVE_TIEMPO_RECURSO, toValue(faseId)]),
    queryFn: () => getTiempoRecurso(toValue(faseId)),
    enabled: computed(() => Number.isInteger(toValue(faseId)) && toValue(faseId) > 0),
  })
}

export function useGuardarTiempoRecurso(faseId: MaybeRefOrGetter<number>) {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (body: TiempoRecurso) => guardarTiempoRecurso(toValue(faseId), body),
    onSuccess: (data) => {
      qc.setQueryData([...CLAVE_TIEMPO_RECURSO, toValue(faseId)], data)
    },
  })
}
