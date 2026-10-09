import { computed, toValue, type MaybeRefOrGetter } from 'vue'
import { useMutation, useQuery, useQueryClient } from '@tanstack/vue-query'
import {
  borrarDelBanco,
  cargarEnBanco,
  crearEnBanco,
  editarEnBanco,
  listarBanco,
  type PreguntaDelBanco,
} from '@/api/bancoPreguntas'

export const CLAVE_BANCO = ['banco-preguntas'] as const

/**
 * El banco de preguntas de control interno (V57). `habilitar` deja montarlo en el diálogo de la 3.1 sin pedirlo hasta
 * que se abre.
 */
export function useBancoPreguntas(habilitar: MaybeRefOrGetter<boolean> = true) {
  return useQuery({
    queryKey: CLAVE_BANCO,
    queryFn: listarBanco,
    enabled: computed(() => toValue(habilitar)),
  })
}

function useInvalidar() {
  const qc = useQueryClient()
  return () => qc.invalidateQueries({ queryKey: CLAVE_BANCO })
}

export function useCrearEnBanco() {
  const invalidar = useInvalidar()
  return useMutation({ mutationFn: (body: PreguntaDelBanco) => crearEnBanco(body), onSuccess: invalidar })
}

export function useEditarEnBanco() {
  const invalidar = useInvalidar()
  return useMutation({
    mutationFn: ({ id, ...body }: PreguntaDelBanco & { id: number; version: string }) => editarEnBanco(id, body),
    onSuccess: invalidar,
  })
}

export function useBorrarDelBanco() {
  const invalidar = useInvalidar()
  return useMutation({ mutationFn: (id: number) => borrarDelBanco(id), onSuccess: invalidar })
}

export function useCargarEnBanco() {
  const invalidar = useInvalidar()
  return useMutation({ mutationFn: (preguntas: PreguntaDelBanco[]) => cargarEnBanco(preguntas), onSuccess: invalidar })
}
