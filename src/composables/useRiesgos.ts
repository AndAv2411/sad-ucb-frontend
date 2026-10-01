import { computed, toValue, type MaybeRefOrGetter } from 'vue'
import { useMutation, useQuery, useQueryClient } from '@tanstack/vue-query'
import {
  actualizarRiesgo,
  borrarRiesgo,
  crearRiesgo,
  getMapaCalor,
  listarRiesgos,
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
export function useMapaCalor(
  faseId: MaybeRefOrGetter<number>,
  cicloId: MaybeRefOrGetter<number | null> = null,
) {
  return useQuery({
    queryKey: computed(() => [...CLAVE_RIESGOS, toValue(faseId), 'mapa-calor', toValue(cicloId)]),
    queryFn: () => getMapaCalor(toValue(faseId), toValue(cicloId)),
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
