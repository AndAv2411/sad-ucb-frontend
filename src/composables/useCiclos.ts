import { computed, toValue, type MaybeRefOrGetter } from 'vue'
import { useMutation, useQuery, useQueryClient } from '@tanstack/vue-query'
import {
  borrarCiclo,
  crearCiclo,
  listarCiclos,
  actualizarCiclo,
  type CicloAuditoriaCreate,
} from '@/api/ciclos'
import { CLAVE_EVIDENCIAS } from '@/composables/useEvidencias'

export const CLAVE_CICLOS = ['ciclos'] as const

/**
 * Catálogo de ciclos del proyecto. Cambia poco (se define al principio del
 * encargo), así que se cachea un rato en vez de revalidarse en cada pantalla
 * que lo consulta — 3.1 y 3.2 lo usan las dos.
 */
export function useCiclos(proyectoId: MaybeRefOrGetter<number>) {
  return useQuery({
    queryKey: computed(() => [...CLAVE_CICLOS, toValue(proyectoId)]),
    queryFn: () => listarCiclos(toValue(proyectoId)),
    enabled: computed(() => Number.isInteger(toValue(proyectoId)) && toValue(proyectoId) > 0),
    staleTime: 60_000,
  })
}

function useInvalidarCiclos(proyectoId: MaybeRefOrGetter<number>) {
  const qc = useQueryClient()
  return () => qc.invalidateQueries({ queryKey: [...CLAVE_CICLOS, toValue(proyectoId)] })
}

/** Nombre repetido dentro del proyecto → 409. */
export function useCrearCiclo(proyectoId: MaybeRefOrGetter<number>) {
  const invalidar = useInvalidarCiclos(proyectoId)
  return useMutation({
    mutationFn: (body: CicloAuditoriaCreate) => crearCiclo(toValue(proyectoId), body),
    onSuccess: invalidar,
  })
}

export function useActualizarCiclo(proyectoId: MaybeRefOrGetter<number>) {
  const invalidar = useInvalidarCiclos(proyectoId)
  return useMutation({
    mutationFn: ({ id, body }: { id: number; body: CicloAuditoriaCreate }) =>
      actualizarCiclo(id, body),
    onSuccess: invalidar,
  })
}

/**
 * Borrar un ciclo **no borra sus archivos**: el backend les deja `ciclo_id` en null
 * (`ON DELETE SET NULL`). Por eso también se invalidan las evidencias — si no, la pantalla seguiría
 * mostrándolos dentro de un ciclo que ya no existe.
 */
export function useBorrarCiclo(proyectoId: MaybeRefOrGetter<number>) {
  const invalidar = useInvalidarCiclos(proyectoId)
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (cicloId: number) => borrarCiclo(cicloId),
    onSuccess: () => {
      invalidar()
      qc.invalidateQueries({ queryKey: CLAVE_EVIDENCIAS })
      // Sus preguntas del cuestionario (3.1) se borran con él (V48). La clave a mano, como `['mpa']` en useFases.
      qc.invalidateQueries({ queryKey: ['preguntas-cuestionario'] })
      // Y sus secciones (V61).
      qc.invalidateQueries({ queryKey: ['secciones-cuestionario'] })
    },
  })
}
