import { computed, toValue, type MaybeRefOrGetter } from 'vue'
import { useMutation, useQuery, useQueryClient } from '@tanstack/vue-query'
import {
  actualizarHallazgo,
  borrarHallazgo,
  crearHallazgo,
  listarHallazgos,
  type HallazgoCampos,
} from '@/api/hallazgos'

export const CLAVE_HALLAZGOS = ['hallazgos'] as const

export function useHallazgos(proyectoId: MaybeRefOrGetter<number>) {
  return useQuery({
    queryKey: computed(() => [...CLAVE_HALLAZGOS, toValue(proyectoId)]),
    queryFn: () => listarHallazgos(toValue(proyectoId)),
    enabled: computed(() => Number.isInteger(toValue(proyectoId)) && toValue(proyectoId) > 0),
  })
}

export function useCrearHallazgo(proyectoId: MaybeRefOrGetter<number>) {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (body: HallazgoCampos) => crearHallazgo(toValue(proyectoId), body),
    onSuccess: () =>
      qc.invalidateQueries({ queryKey: [...CLAVE_HALLAZGOS, toValue(proyectoId)] }),
  })
}

export function useActualizarHallazgo(proyectoId: MaybeRefOrGetter<number>) {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: ({ id, body }: { id: number; body: HallazgoCampos }) =>
      actualizarHallazgo(id, body),
    onSuccess: () =>
      qc.invalidateQueries({ queryKey: [...CLAVE_HALLAZGOS, toValue(proyectoId)] }),
  })
}

export function useBorrarHallazgo(proyectoId: MaybeRefOrGetter<number>) {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (id: number) => borrarHallazgo(id),
    onSuccess: () =>
      qc.invalidateQueries({ queryKey: [...CLAVE_HALLAZGOS, toValue(proyectoId)] }),
  })
}
