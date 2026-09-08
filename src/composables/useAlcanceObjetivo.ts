import { computed, toValue, type MaybeRefOrGetter } from 'vue'
import { useMutation, useQuery, useQueryClient } from '@tanstack/vue-query'
import {
  getAlcanceObjetivo,
  guardarAlcanceObjetivo,
  type AlcanceObjetivo,
} from '@/api/alcanceObjetivo'

export const CLAVE_ALCANCE_OBJETIVO = ['alcance-objetivo'] as const

export function useAlcanceObjetivo(faseId: MaybeRefOrGetter<number>) {
  return useQuery({
    queryKey: computed(() => [...CLAVE_ALCANCE_OBJETIVO, toValue(faseId)]),
    queryFn: () => getAlcanceObjetivo(toValue(faseId)),
    enabled: computed(() => Number.isInteger(toValue(faseId)) && toValue(faseId) > 0),
  })
}

export function useGuardarAlcanceObjetivo(faseId: MaybeRefOrGetter<number>) {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (body: AlcanceObjetivo) => guardarAlcanceObjetivo(toValue(faseId), body),
    onSuccess: (data) => {
      qc.setQueryData([...CLAVE_ALCANCE_OBJETIVO, toValue(faseId)], data)
    },
  })
}
