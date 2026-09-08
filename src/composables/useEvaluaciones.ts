import { computed, toValue, type MaybeRefOrGetter } from 'vue'
import { useMutation, useQuery, useQueryClient } from '@tanstack/vue-query'
import { guardarEvaluacion, listarEvaluaciones, type EvaluacionCreate } from '@/api/evaluaciones'

export const CLAVE_EVALUACIONES = ['evaluaciones'] as const

export function useEvaluaciones(proyectoId: MaybeRefOrGetter<number>) {
  return useQuery({
    queryKey: computed(() => [...CLAVE_EVALUACIONES, toValue(proyectoId)]),
    queryFn: () => listarEvaluaciones(toValue(proyectoId)),
    enabled: computed(() => Number.isInteger(toValue(proyectoId)) && toValue(proyectoId) > 0),
  })
}

/**
 * Alta y corrección son la misma mutación: el backend hace upsert por miembro
 * (ver `api/evaluaciones`). Por eso no hay `useActualizarEvaluacion`.
 */
export function useGuardarEvaluacion(proyectoId: MaybeRefOrGetter<number>) {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (body: EvaluacionCreate) => guardarEvaluacion(toValue(proyectoId), body),
    onSuccess: () =>
      qc.invalidateQueries({ queryKey: [...CLAVE_EVALUACIONES, toValue(proyectoId)] }),
  })
}
