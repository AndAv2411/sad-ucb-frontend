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
      // Ojo: el `PUT` **no** devuelve lo persistido, devuelve el objeto que el
      // backend tenía en memoria. Coincide mientras la base no recorte nada —
      // acá son campos de texto, así que coincide—, pero no es lo mismo. En
      // materialidad sí difiere y por eso ahí se relee (ver `useMaterialidad`).
      qc.setQueryData([...CLAVE_ENTORNO_EXTERNO, toValue(faseId)], data)
    },
  })
}
