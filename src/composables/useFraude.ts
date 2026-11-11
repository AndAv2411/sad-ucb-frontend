import { computed, toValue, type MaybeRefOrGetter } from 'vue'
import { useMutation, useQuery, useQueryClient } from '@tanstack/vue-query'
import {
  getEvaluacionFraude,
  guardarEvaluacionFraude,
  type EvaluacionFraudeGuardar,
} from '@/api/fraude'

export const CLAVE_FRAUDE = ['fraude'] as const

/** Los factores de riesgo de fraude de la 4.3 (V72), con lo respondido. */
export function useEvaluacionFraude(faseId: MaybeRefOrGetter<number>) {
  return useQuery({
    queryKey: computed(() => [...CLAVE_FRAUDE, toValue(faseId)]),
    queryFn: () => getEvaluacionFraude(toValue(faseId)),
    enabled: computed(() => Number.isInteger(toValue(faseId)) && toValue(faseId) > 0),
  })
}

/**
 * Guarda y siembra la caché con la respuesta: el backend relee lo guardado antes de responder, así que la versión
 * que vuelve es la que el próximo guardado va a comparar. Guardar pasa la sub-fase a «En proceso».
 */
export function useGuardarEvaluacionFraude(faseId: MaybeRefOrGetter<number>) {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (body: EvaluacionFraudeGuardar) => guardarEvaluacionFraude(toValue(faseId), body),
    onSuccess: (guardada) => {
      qc.setQueryData([...CLAVE_FRAUDE, toValue(faseId)], guardada)
      qc.invalidateQueries({ queryKey: ['fases'] })
    },
  })
}
