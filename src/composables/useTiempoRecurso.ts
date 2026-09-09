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
      // Ojo: el `PUT` **no** devuelve lo persistido, devuelve el objeto que el
      // backend tenía en memoria. Coincide mientras la base no recorte nada —
      // acá son campos de texto, así que coincide—, pero no es lo mismo. En
      // materialidad sí difiere y por eso ahí se relee (ver `useMaterialidad`).
      qc.setQueryData([...CLAVE_TIEMPO_RECURSO, toValue(faseId)], data)
    },
  })
}
