import { computed, toValue, type MaybeRefOrGetter } from 'vue'
import { useMutation, useQuery, useQueryClient } from '@tanstack/vue-query'
import {
  aprobarFlujograma,
  listarFlujogramas,
  rechazarFlujograma,
  type FlujogramaCiclo,
} from '@/api/flujogramas'
import { CLAVE_EVIDENCIAS } from '@/composables/useEvidencias'
import { esFlujogramaDesactualizado } from '@/lib/errores'

/**
 * Cuelga de la clave de las evidencias a propósito (V63, P8): el estado de cada ciclo depende de sus archivos vigentes,
 * así que todo lo que invalida las evidencias (subir, versión nueva, guardar desde el editor, borrar) lo vuelve a pedir
 * sin que cada mutación tenga que acordarse.
 */
export const clavesFlujogramas = (faseId: number) => [...CLAVE_EVIDENCIAS, 'flujogramas', faseId] as const

export function useFlujogramas(faseId: MaybeRefOrGetter<number>, habilitar: MaybeRefOrGetter<boolean> = true) {
  return useQuery({
    queryKey: computed(() => clavesFlujogramas(toValue(faseId))),
    queryFn: () => listarFlujogramas(toValue(faseId)),
    enabled: computed(() => toValue(habilitar) && Number.isInteger(toValue(faseId)) && toValue(faseId) > 0),
  })
}

/**
 * Aprobar o rechazar el flujograma de un ciclo. La respuesta reemplaza a ese ciclo en la lista; un 409 «Flujograma
 * desactualizado» vuelve a pedir los archivos (y con ellos, la lista).
 */
export function useRevisarFlujograma(faseId: MaybeRefOrGetter<number>) {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (v: { cicloId: number; evidenciaIds: number[]; motivo?: string }) =>
      v.motivo == null
        ? aprobarFlujograma(toValue(faseId), v.cicloId, v.evidenciaIds)
        : rechazarFlujograma(toValue(faseId), v.cicloId, v.evidenciaIds, v.motivo),
    onSuccess: (revisado) =>
      qc.setQueryData<FlujogramaCiclo[]>(clavesFlujogramas(toValue(faseId)), (lista) =>
        lista?.map((c) => (c.cicloId === revisado.cicloId ? revisado : c)),
      ),
    onError: (e) => {
      if (esFlujogramaDesactualizado(e)) void qc.invalidateQueries({ queryKey: CLAVE_EVIDENCIAS })
    },
  })
}
