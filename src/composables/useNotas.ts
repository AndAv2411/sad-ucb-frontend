import { computed, toValue, type MaybeRefOrGetter } from 'vue'
import { useMutation, useQuery, useQueryClient } from '@tanstack/vue-query'
import {
  borrarNota,
  crearNota,
  devolverNota,
  editarNota,
  listarNotas,
  marcarNotaLista,
  misTareas,
  reasignarNota,
  type NotaNueva,
} from '@/api/notas'
import { useHoy } from '@/composables/useHoy'
import { contarTareasPor } from '@/lib/notas'

/**
 * Una sola clave para las notas de las sub-fases y «Mis tareas»: cualquier cambio en una nota puede mover las dos (una
 * marcada como lista sale de «Mis tareas»), así que las mutaciones invalidan la clave entera.
 */
export const CLAVE_NOTAS = ['notas'] as const

export function useNotasDeFase(faseId: MaybeRefOrGetter<number>, habilitar: MaybeRefOrGetter<boolean> = true) {
  return useQuery({
    queryKey: computed(() => [...CLAVE_NOTAS, 'fase', toValue(faseId)]),
    queryFn: () => listarNotas(toValue(faseId)),
    enabled: computed(() => toValue(habilitar) && Number.isInteger(toValue(faseId)) && toValue(faseId) > 0),
  })
}

export function useMisTareas() {
  return useQuery({ queryKey: [...CLAVE_NOTAS, 'mias'], queryFn: misTareas })
}

/**
 * «Mis tareas» contadas por proyecto y por sub-fase, para las etiquetas de `/proyectos`, del panel y de la lista de
 * sub-fases (2026-10-06). Es la misma consulta que la tarjeta del panel: no pide nada de más.
 */
export function useConteoDeTareas() {
  const tareas = useMisTareas()
  const hoyLocal = useHoy()
  const lista = computed(() => tareas.data.value ?? [])
  return {
    porProyecto: computed(() => contarTareasPor(lista.value, 'proyectoId', hoyLocal.value)),
    porFase: computed(() => contarTareasPor(lista.value, 'faseId', hoyLocal.value)),
  }
}

function useInvalidar() {
  const qc = useQueryClient()
  return () => qc.invalidateQueries({ queryKey: CLAVE_NOTAS })
}

export function useCrearNota(faseId: MaybeRefOrGetter<number>) {
  const invalidar = useInvalidar()
  return useMutation({ mutationFn: (body: NotaNueva) => crearNota(toValue(faseId), body), onSuccess: invalidar })
}

export function useEditarNota() {
  const invalidar = useInvalidar()
  return useMutation({
    mutationFn: ({ id, ...body }: { id: number; texto: string; fechaLimite: string | null; version: string }) =>
      editarNota(id, body),
    onSuccess: invalidar,
  })
}

export function useBorrarNota() {
  const invalidar = useInvalidar()
  return useMutation({ mutationFn: (id: number) => borrarNota(id), onSuccess: invalidar })
}

export function useMarcarNotaLista() {
  const invalidar = useInvalidar()
  return useMutation({
    mutationFn: ({ id, lista }: { id: number; lista: boolean }) => marcarNotaLista(id, lista),
    onSuccess: invalidar,
  })
}

/** Devolver una tarea lista (V51): vuelve a «Pendiente» con motivo; opcionalmente, a otra persona. */
export function useDevolverNota() {
  const invalidar = useInvalidar()
  return useMutation({
    mutationFn: ({ id, ...body }: { id: number; motivo: string; destinatarioId?: number | null; version: string }) =>
      devolverNota(id, body),
    onSuccess: invalidar,
  })
}

/** Reasignar una tarea a otro miembro (V51). */
export function useReasignarNota() {
  const invalidar = useInvalidar()
  return useMutation({
    mutationFn: ({ id, ...body }: { id: number; destinatarioId: number; motivo?: string | null; version: string }) =>
      reasignarNota(id, body),
    onSuccess: invalidar,
  })
}
