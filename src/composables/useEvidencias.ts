import { computed, toValue, type MaybeRefOrGetter } from 'vue'
import { useMutation, useQuery, useQueryClient } from '@tanstack/vue-query'
import {
  borrarEvidencia,
  listarEvidencias,
  subirEvidencia,
  type SubirEvidenciaArgs,
} from '@/api/evidencias'
import type { ContextoEvidencia } from '@/types/domain'

export const CLAVE_EVIDENCIAS = ['evidencias'] as const

/**
 * Evidencias de un proyecto, filtradas por contexto y —opcionalmente— por
 * sub-fase.
 *
 * El endpoint lista **por proyecto**, así que sin filtrar por `faseId` los
 * documentos de respaldo (`contexto=OTRO`, presentes en las 11 sub-fases)
 * aparecerían repetidos en todas las pantallas. El recorte lo hace el servidor:
 * baja solo lo que la pantalla va a mostrar.
 */
export function useEvidencias(
  proyectoId: MaybeRefOrGetter<number>,
  contexto: MaybeRefOrGetter<ContextoEvidencia | undefined>,
  faseId?: MaybeRefOrGetter<number | undefined>,
  /** Ciclo de auditoría: solo lo usan 3.1 y 3.2, que emparejan por ciclo. */
  cicloId?: MaybeRefOrGetter<number | null | undefined>,
  /** Para quien solo la necesita en algunas sub-fases (el aviso de preparar la 5.2). */
  habilitado: MaybeRefOrGetter<boolean> = true,
) {
  return useQuery({
    queryKey: computed(() => [
      ...CLAVE_EVIDENCIAS,
      toValue(proyectoId),
      toValue(contexto) ?? null,
      toValue(faseId) ?? null,
      toValue(cicloId) ?? null,
    ]),
    queryFn: () =>
      listarEvidencias(toValue(proyectoId), {
        contexto: toValue(contexto),
        faseId: toValue(faseId),
        cicloId: toValue(cicloId),
      }),
    enabled: computed(
      () => toValue(habilitado) && Number.isInteger(toValue(proyectoId)) && toValue(proyectoId) > 0,
    ),
  })
}

export function useSubirEvidencia() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (args: SubirEvidenciaArgs) => subirEvidencia(args),
    onSuccess: () => qc.invalidateQueries({ queryKey: CLAVE_EVIDENCIAS }),
  })
}

/** Ver `borrarEvidencia` en `api/evidencias.ts`: borrado lógico, solo el autor. */
export function useBorrarEvidencia() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (id: number) => borrarEvidencia(id),
    onSuccess: () => qc.invalidateQueries({ queryKey: CLAVE_EVIDENCIAS }),
  })
}
