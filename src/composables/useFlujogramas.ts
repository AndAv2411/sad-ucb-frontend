import { computed, toValue, type MaybeRefOrGetter } from 'vue'
import { useMutation, useQuery, useQueryClient } from '@tanstack/vue-query'
import {
  aprobarFlujograma,
  guardarEntendimiento,
  listarFlujogramas,
  rechazarFlujograma,
  type EntendimientoCiclo,
  type FlujogramaCiclo,
} from '@/api/flujogramas'
import { CLAVE_CICLOS } from '@/composables/useCiclos'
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
    mutationFn: (v: {
      cicloId: number
      evidenciaIds: number[]
      motivo?: string
      entendimientoVersion?: string | null
    }) =>
      v.motivo == null
        ? aprobarFlujograma(toValue(faseId), v.cicloId, v.evidenciaIds, v.entendimientoVersion ?? null)
        : rechazarFlujograma(toValue(faseId), v.cicloId, v.evidenciaIds, v.motivo, v.entendimientoVersion ?? null),
    onSuccess: (revisado) =>
      qc.setQueryData<FlujogramaCiclo[]>(clavesFlujogramas(toValue(faseId)), (lista) =>
        lista?.map((c) => (c.cicloId === revisado.cicloId ? revisado : c)),
      ),
    onError: (e) => {
      // Cambiaron los archivos o el entendimiento del ciclo: se vuelven a pedir los dos.
      if (esFlujogramaDesactualizado(e)) {
        void qc.invalidateQueries({ queryKey: CLAVE_EVIDENCIAS })
        void qc.invalidateQueries({ queryKey: CLAVE_CICLOS })
      }
    },
  })
}

/**
 * Guarda el entendimiento de un ciclo (V70). Después se vuelven a pedir los ciclos (traen los textos y la versión) y
 * la lista de flujogramas, porque si los textos cambiaron la revisión del ciclo volvió a pendiente.
 */
export function useGuardarEntendimiento(faseId: MaybeRefOrGetter<number>) {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (v: { cicloId: number; body: EntendimientoCiclo }) =>
      guardarEntendimiento(toValue(faseId), v.cicloId, v.body),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: CLAVE_CICLOS })
      void qc.invalidateQueries({ queryKey: clavesFlujogramas(toValue(faseId)) })
    },
  })
}
