import { computed, toValue, type MaybeRefOrGetter } from 'vue'
import { useMutation, useQuery, useQueryClient } from '@tanstack/vue-query'
import {
  agregarDesdeBanco,
  aprobarPregunta,
  borrarPregunta,
  crearPregunta,
  editarPregunta,
  listarPreguntas,
  rechazarPregunta,
} from '@/api/preguntasCuestionario'

/** Borrar un ciclo borra sus preguntas en el servidor: `useBorrarCiclo` invalida esta clave. */
export const CLAVE_PREGUNTAS = ['preguntas-cuestionario'] as const

/**
 * Las preguntas de la 3.1. `habilitar` deja montarla en una pantalla que no siempre es la 3.1 (la de las firmas,
 * `FaseView`) sin pedir nada en las demás sub-fases.
 */
export function usePreguntasCuestionario(
  faseId: MaybeRefOrGetter<number>,
  habilitar: MaybeRefOrGetter<boolean> = true,
) {
  return useQuery({
    queryKey: computed(() => [...CLAVE_PREGUNTAS, toValue(faseId)]),
    queryFn: () => listarPreguntas(toValue(faseId)),
    enabled: computed(() => toValue(habilitar) && Number.isInteger(toValue(faseId)) && toValue(faseId) > 0),
  })
}

function useInvalidar(faseId: MaybeRefOrGetter<number>) {
  const qc = useQueryClient()
  return () => qc.invalidateQueries({ queryKey: [...CLAVE_PREGUNTAS, toValue(faseId)] })
}

export function useCrearPregunta(faseId: MaybeRefOrGetter<number>) {
  const invalidar = useInvalidar(faseId)
  return useMutation({
    mutationFn: (body: { cicloId: number | null; texto: string }) => crearPregunta(toValue(faseId), body),
    onSuccess: invalidar,
  })
}

/** Copia preguntas del banco a un ciclo, o sin ciclo (V57, V58). */
export function useAgregarDesdeBanco(faseId: MaybeRefOrGetter<number>) {
  const invalidar = useInvalidar(faseId)
  return useMutation({
    mutationFn: (body: { cicloId: number | null; preguntaIds: number[] }) =>
      agregarDesdeBanco(toValue(faseId), body),
    onSuccess: invalidar,
  })
}

export function useEditarPregunta(faseId: MaybeRefOrGetter<number>) {
  const invalidar = useInvalidar(faseId)
  return useMutation({
    mutationFn: ({ id, texto, version }: { id: number; texto: string; version: string }) =>
      editarPregunta(id, { texto, version }),
    onSuccess: invalidar,
  })
}

export function useBorrarPregunta(faseId: MaybeRefOrGetter<number>) {
  const invalidar = useInvalidar(faseId)
  return useMutation({
    mutationFn: (id: number) => borrarPregunta(id),
    onSuccess: invalidar,
  })
}

export function useAprobarPregunta(faseId: MaybeRefOrGetter<number>) {
  const invalidar = useInvalidar(faseId)
  return useMutation({
    mutationFn: ({ id, version }: { id: number; version: string }) => aprobarPregunta(id, version),
    onSuccess: invalidar,
  })
}

export function useRechazarPregunta(faseId: MaybeRefOrGetter<number>) {
  const invalidar = useInvalidar(faseId)
  return useMutation({
    mutationFn: ({ id, motivo, version }: { id: number; motivo: string; version: string }) =>
      rechazarPregunta(id, motivo, version),
    onSuccess: invalidar,
  })
}
