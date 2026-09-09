import { computed, toValue, type MaybeRefOrGetter } from 'vue'
import { useMutation, useQuery, useQueryClient } from '@tanstack/vue-query'
import {
  getNaturalezaEntidad,
  guardarNaturalezaEntidad,
  type NaturalezaEntidad,
} from '@/api/naturalezaEntidad'

export const CLAVE_NATURALEZA_ENTIDAD = ['naturaleza-entidad'] as const

export function useNaturalezaEntidad(faseId: MaybeRefOrGetter<number>) {
  return useQuery({
    queryKey: computed(() => [...CLAVE_NATURALEZA_ENTIDAD, toValue(faseId)]),
    queryFn: () => getNaturalezaEntidad(toValue(faseId)),
    enabled: computed(() => Number.isInteger(toValue(faseId)) && toValue(faseId) > 0),
  })
}

export function useGuardarNaturalezaEntidad(faseId: MaybeRefOrGetter<number>) {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (body: NaturalezaEntidad) => guardarNaturalezaEntidad(toValue(faseId), body),
    onSuccess: (data) => {
      // Ojo: el `PUT` **no** devuelve lo persistido, devuelve el objeto que el
      // backend tenía en memoria. Coincide mientras la base no recorte nada —
      // acá son campos de texto, así que coincide—, pero no es lo mismo. En
      // materialidad sí difiere y por eso ahí se relee (ver `useMaterialidad`).
      qc.setQueryData([...CLAVE_NATURALEZA_ENTIDAD, toValue(faseId)], data)
    },
  })
}
