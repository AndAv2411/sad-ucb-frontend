import { computed, toValue, type MaybeRefOrGetter } from 'vue'
import { useMutation, useQuery, useQueryClient } from '@tanstack/vue-query'
import {
  actualizarAsuntoClave,
  borrarAsuntoClave,
  crearAsuntoClave,
  listarAsuntosClave,
  type AsuntoClaveAlta,
  type AsuntoClaveCampos,
} from '@/api/asuntosClave'

export const CLAVE_ASUNTOS_CLAVE = ['asuntos-clave'] as const

const habilitado = (faseId: MaybeRefOrGetter<number>) =>
  computed(() => Number.isInteger(toValue(faseId)) && toValue(faseId) > 0)

export function useAsuntosClave(faseId: MaybeRefOrGetter<number>) {
  return useQuery({
    queryKey: computed(() => [...CLAVE_ASUNTOS_CLAVE, toValue(faseId)]),
    queryFn: () => listarAsuntosClave(toValue(faseId)),
    enabled: habilitado(faseId),
  })
}

function useInvalidar(faseId: MaybeRefOrGetter<number>) {
  const qc = useQueryClient()
  return () => qc.invalidateQueries({ queryKey: [...CLAVE_ASUNTOS_CLAVE, toValue(faseId)] })
}

export function useCrearAsuntoClave(faseId: MaybeRefOrGetter<number>) {
  const invalidar = useInvalidar(faseId)
  return useMutation({
    mutationFn: (body: AsuntoClaveAlta) => crearAsuntoClave(toValue(faseId), body),
    onSuccess: invalidar,
  })
}

export function useActualizarAsuntoClave(faseId: MaybeRefOrGetter<number>) {
  const invalidar = useInvalidar(faseId)
  return useMutation({
    mutationFn: ({ id, body }: { id: number; body: AsuntoClaveCampos & { version: string } }) =>
      actualizarAsuntoClave(id, body),
    onSuccess: invalidar,
  })
}

export function useBorrarAsuntoClave(faseId: MaybeRefOrGetter<number>) {
  const invalidar = useInvalidar(faseId)
  return useMutation({
    mutationFn: (id: number) => borrarAsuntoClave(id),
    onSuccess: invalidar,
  })
}
