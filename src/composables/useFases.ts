import { computed, toValue, type MaybeRefOrGetter } from 'vue'
import { useMutation, useQuery, useQueryClient } from '@tanstack/vue-query'
import {
  aprobarFase,
  deshacerRevisionFase,
  revisarFase,
  getFase,
  getHistorialFase,
  getIndiceFases,
  observarFase,
  prepararFase,
  retirarFase,
} from '@/api/fases'
import { CLAVE_PROYECTOS } from '@/composables/useProyectos'

export const CLAVE_FASES = ['fases'] as const

function idValido(id: MaybeRefOrGetter<number>) {
  return computed(() => Number.isInteger(toValue(id)) && toValue(id) > 0)
}

/** Los 5 grupos de fases padre con su progreso — la portada del proyecto. */
export function useIndiceFases(proyectoId: MaybeRefOrGetter<number>) {
  return useQuery({
    queryKey: computed(() => [...CLAVE_FASES, 'indice', toValue(proyectoId)]),
    queryFn: () => getIndiceFases(toValue(proyectoId)),
    enabled: idValido(proyectoId),
  })
}

export function useFase(faseId: MaybeRefOrGetter<number>) {
  return useQuery({
    queryKey: computed(() => [...CLAVE_FASES, toValue(faseId)]),
    queryFn: () => getFase(toValue(faseId)),
    enabled: idValido(faseId),
  })
}

export function useHistorialFase(
  faseId: MaybeRefOrGetter<number>,
  habilitado: MaybeRefOrGetter<boolean> = true,
) {
  return useQuery({
    queryKey: computed(() => [...CLAVE_FASES, toValue(faseId), 'historial']),
    queryFn: () => getHistorialFase(toValue(faseId)),
    enabled: computed(() => idValido(faseId).value && toValue(habilitado)),
  })
}

/**
 * Transiciones de la máquina de estados. Una transición puede cambiar el
 * progreso del índice y el `estado` agregado del proyecto, así que se invalida
 * todo lo relacionado en vez de parchear la caché a mano.
 */
export function useTransicionFase(faseId: MaybeRefOrGetter<number>) {
  const qc = useQueryClient()

  function invalidar() {
    qc.invalidateQueries({ queryKey: CLAVE_FASES })
    qc.invalidateQueries({ queryKey: CLAVE_PROYECTOS })
    qc.invalidateQueries({ queryKey: ['dashboard'] })
    // El bloqueo del MPA sale del estado de la 5.2: preparar lo bloquea, y
    // observar o retirar lo desbloquean. `['mpa']` y no `CLAVE_MPA` para no importar el
    // módulo del MPA desde el de fases.
    qc.invalidateQueries({ queryKey: ['mpa'] })
  }

  const preparar = useMutation({
    mutationFn: () => prepararFase(toValue(faseId)),
    onSuccess: invalidar,
  })
  const retirar = useMutation({
    mutationFn: () => retirarFase(toValue(faseId)),
    onSuccess: invalidar,
  })
  const revisar = useMutation({
    mutationFn: () => revisarFase(toValue(faseId)),
    onSuccess: invalidar,
  })
  const deshacerRevision = useMutation({
    mutationFn: () => deshacerRevisionFase(toValue(faseId)),
    onSuccess: invalidar,
  })
  const aprobar = useMutation({
    mutationFn: () => aprobarFase(toValue(faseId)),
    onSuccess: invalidar,
  })
  const observar = useMutation({
    mutationFn: (comentario: string) => observarFase(toValue(faseId), comentario),
    onSuccess: invalidar,
  })

  return { preparar, retirar, revisar, deshacerRevision, aprobar, observar }
}
