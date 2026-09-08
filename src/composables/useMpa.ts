import { computed, toValue, type MaybeRefOrGetter } from 'vue'
import { useMutation, useQuery, useQueryClient } from '@tanstack/vue-query'
import { getMpa, subirMpaFinal } from '@/api/mpa'
import { CLAVE_EVIDENCIAS } from '@/composables/useEvidencias'

export const CLAVE_MPA = ['mpa'] as const

export function useMpa(faseId: MaybeRefOrGetter<number>) {
  return useQuery({
    queryKey: computed(() => [...CLAVE_MPA, toValue(faseId)]),
    queryFn: () => getMpa(toValue(faseId)),
    enabled: computed(() => Number.isInteger(toValue(faseId)) && toValue(faseId) > 0),
  })
}

export function useSubirMpaFinal(faseId: MaybeRefOrGetter<number>) {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (archivo: File) => subirMpaFinal(toValue(faseId), archivo),
    onSuccess: (data) => {
      qc.setQueryData([...CLAVE_MPA, toValue(faseId)], data)
      // La subida crea de paso una evidencia MPA_FINAL: sin invalidar esto, el
      // listado de versiones de la pantalla no mostraría la recién subida.
      qc.invalidateQueries({ queryKey: CLAVE_EVIDENCIAS })
    },
  })
}
