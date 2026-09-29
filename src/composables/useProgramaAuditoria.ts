import { computed, toValue, type MaybeRefOrGetter } from 'vue'
import { useMutation, useQuery, useQueryClient } from '@tanstack/vue-query'
import {
  actualizarProcedimiento,
  borrarProcedimiento,
  crearProcedimiento,
  listarProcedimientos,
  sugerirProcedimientos,
  type ProcedimientoCreate,
} from '@/api/programa'

export const CLAVE_PROGRAMA = ['programa-auditoria'] as const

const habilitado = (faseId: MaybeRefOrGetter<number>) =>
  computed(() => Number.isInteger(toValue(faseId)) && toValue(faseId) > 0)

export function useProcedimientos(faseId: MaybeRefOrGetter<number>) {
  return useQuery({
    queryKey: computed(() => [...CLAVE_PROGRAMA, toValue(faseId)]),
    queryFn: () => listarProcedimientos(toValue(faseId)),
    enabled: habilitado(faseId),
  })
}

function useInvalidar(faseId: MaybeRefOrGetter<number>) {
  const qc = useQueryClient()
  return () => qc.invalidateQueries({ queryKey: [...CLAVE_PROGRAMA, toValue(faseId)] })
}

export function useCrearProcedimiento(faseId: MaybeRefOrGetter<number>) {
  const invalidar = useInvalidar(faseId)
  return useMutation({
    mutationFn: (body: ProcedimientoCreate) => crearProcedimiento(toValue(faseId), body),
    onSuccess: invalidar,
  })
}

export function useActualizarProcedimiento(faseId: MaybeRefOrGetter<number>) {
  const invalidar = useInvalidar(faseId)
  return useMutation({
    mutationFn: ({ id, body }: { id: number; body: ProcedimientoCreate }) =>
      actualizarProcedimiento(id, body),
    onSuccess: invalidar,
  })
}

export function useBorrarProcedimiento(faseId: MaybeRefOrGetter<number>) {
  const invalidar = useInvalidar(faseId)
  return useMutation({
    mutationFn: (id: number) => borrarProcedimiento(id),
    onSuccess: invalidar,
  })
}

/** Como `useSugerirRiesgos`: mutación, para que solo corra cuando el usuario la pide. */
export function useSugerirProcedimientos(faseId: MaybeRefOrGetter<number>) {
  return useMutation({
    mutationFn: () => sugerirProcedimientos(toValue(faseId)),
  })
}
