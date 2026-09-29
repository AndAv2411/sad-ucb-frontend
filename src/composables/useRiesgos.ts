import { computed, toValue, type MaybeRefOrGetter } from 'vue'
import { useMutation, useQuery, useQueryClient } from '@tanstack/vue-query'
import {
  actualizarRiesgo,
  borrarRiesgo,
  crearRiesgo,
  getMapaCalor,
  listarRiesgos,
  sugerirRiesgos,
  type RiesgoCreate,
} from '@/api/riesgos'

export const CLAVE_RIESGOS = ['riesgos'] as const

const habilitado = (faseId: MaybeRefOrGetter<number>) =>
  computed(() => Number.isInteger(toValue(faseId)) && toValue(faseId) > 0)

export function useRiesgos(faseId: MaybeRefOrGetter<number>) {
  return useQuery({
    queryKey: computed(() => [...CLAVE_RIESGOS, toValue(faseId)]),
    queryFn: () => listarRiesgos(toValue(faseId)),
    enabled: habilitado(faseId),
  })
}

/**
 * El mapa se recalcula en el servidor a partir de los riesgos, así que
 * cualquier alta, edición o borrado lo invalida — de ahí que las mutaciones
 * invaliden toda la clave y no solo el listado.
 */
export function useMapaCalor(faseId: MaybeRefOrGetter<number>) {
  return useQuery({
    queryKey: computed(() => [...CLAVE_RIESGOS, toValue(faseId), 'mapa-calor']),
    queryFn: () => getMapaCalor(toValue(faseId)),
    enabled: habilitado(faseId),
  })
}

function useInvalidar(faseId: MaybeRefOrGetter<number>) {
  const qc = useQueryClient()
  return () => qc.invalidateQueries({ queryKey: [...CLAVE_RIESGOS, toValue(faseId)] })
}

export function useCrearRiesgo(faseId: MaybeRefOrGetter<number>) {
  const invalidar = useInvalidar(faseId)
  return useMutation({
    mutationFn: (body: RiesgoCreate) => crearRiesgo(toValue(faseId), body),
    onSuccess: invalidar,
  })
}

export function useActualizarRiesgo(faseId: MaybeRefOrGetter<number>) {
  const invalidar = useInvalidar(faseId)
  return useMutation({
    mutationFn: ({ id, body }: { id: number; body: RiesgoCreate }) => actualizarRiesgo(id, body),
    onSuccess: invalidar,
  })
}

export function useBorrarRiesgo(faseId: MaybeRefOrGetter<number>) {
  const invalidar = useInvalidar(faseId)
  return useMutation({
    mutationFn: (id: number) => borrarRiesgo(id),
    onSuccess: invalidar,
  })
}

/**
 * Pedir sugerencias a la IA. Es una mutación y no una consulta aunque no escriba nada: cada llamada
 * cuesta un minuto de modelo y queda en el registro académico, así que solo corre cuando el usuario
 * la pide, nunca por un reintento o un foco de ventana.
 */
export function useSugerirRiesgos(faseId: MaybeRefOrGetter<number>) {
  return useMutation({
    mutationFn: () => sugerirRiesgos(toValue(faseId)),
  })
}
