import { computed, toValue, type MaybeRefOrGetter } from 'vue'
import { useMutation, useQuery, useQueryClient } from '@tanstack/vue-query'
import { getMaterialidad, guardarMaterialidad, type MaterialidadCampos } from '@/api/materialidad'

export const CLAVE_MATERIALIDAD = ['materialidad'] as const

export function useMaterialidad(faseId: MaybeRefOrGetter<number>) {
  return useQuery({
    queryKey: computed(() => [...CLAVE_MATERIALIDAD, toValue(faseId)]),
    queryFn: () => getMaterialidad(toValue(faseId)),
    enabled: computed(() => Number.isInteger(toValue(faseId)) && toValue(faseId) > 0),
  })
}

export function useGuardarMaterialidad(faseId: MaybeRefOrGetter<number>) {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (body: MaterialidadCampos) => guardarMaterialidad(toValue(faseId), body),
    onSuccess: (data) => {
      // El PUT devuelve los calculados ya recalculados por el backend: se
      // siembra la caché con eso en vez de pedir el GET otra vez.
      qc.setQueryData([...CLAVE_MATERIALIDAD, toValue(faseId)], data)
    },
  })
}
