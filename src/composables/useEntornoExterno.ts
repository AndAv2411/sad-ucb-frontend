import { computed, toValue, type MaybeRefOrGetter } from 'vue'
import { useMutation, useQuery, useQueryClient } from '@tanstack/vue-query'
import { getEntornoExterno, guardarEntornoExterno, type EntornoExterno } from '@/api/entornoExterno'

export const CLAVE_ENTORNO_EXTERNO = ['entorno-externo'] as const

export function useEntornoExterno(faseId: MaybeRefOrGetter<number>) {
  return useQuery({
    queryKey: computed(() => [...CLAVE_ENTORNO_EXTERNO, toValue(faseId)]),
    queryFn: () => getEntornoExterno(toValue(faseId)),
    enabled: computed(() => Number.isInteger(toValue(faseId)) && toValue(faseId) > 0),
  })
}

export function useGuardarEntornoExterno(faseId: MaybeRefOrGetter<number>) {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (body: EntornoExterno) => guardarEntornoExterno(toValue(faseId), body),
    onSuccess: (data) => {
      // El PUT devuelve el estado ya persistido: se siembra la caché con eso
      // en vez de pedir el GET otra vez.
      qc.setQueryData([...CLAVE_ENTORNO_EXTERNO, toValue(faseId)], data)
    },
  })
}
