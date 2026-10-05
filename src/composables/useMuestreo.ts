import { computed, toValue, type MaybeRefOrGetter } from 'vue'
import { useMutation, useQuery, useQueryClient } from '@tanstack/vue-query'
import {
  borrarMuestreo,
  crearMuestreo,
  ejecutarMuestreo,
  getMuestreo,
  getObservaciones,
  getPoblacion,
  getResultado,
  guardarMuestreo,
  guardarPartidasEspecificas,
  importarPoblacion,
  listarMuestreos,
  vistaPreviaPoblacion,
  type ImportarPoblacionArgs,
  type MuestreoGuardar,
  type VistaPoblacion,
} from '@/api/muestreo'

/**
 * Consultas del muestreo (4.2). Desde V39 hay varios por sub-fase: la lista va por fase y todo lo
 * demás por muestreo. Cualquier escritura invalida la clave entera: importar, marcar partidas o
 * cambiar un parámetro dejan sin efecto el sorteo, así que la lista, la configuración, las
 * observaciones y el resultado cambian juntos.
 */
export const CLAVE_MUESTREO = ['muestreo'] as const

const valido = (id: MaybeRefOrGetter<number | null | undefined>) =>
  computed(() => {
    const v = toValue(id)
    return v != null && Number.isInteger(v) && v > 0
  })

function useInvalidar() {
  const qc = useQueryClient()
  return () => qc.invalidateQueries({ queryKey: CLAVE_MUESTREO })
}

export function useMuestreos(faseId: MaybeRefOrGetter<number>) {
  return useQuery({
    queryKey: computed(() => [...CLAVE_MUESTREO, 'fase', toValue(faseId)]),
    queryFn: () => listarMuestreos(toValue(faseId)),
    enabled: valido(faseId),
  })
}

export function useCrearMuestreo(faseId: MaybeRefOrGetter<number>) {
  const invalidar = useInvalidar()
  return useMutation({
    mutationFn: (nombre: string) => crearMuestreo(toValue(faseId), nombre),
    onSuccess: invalidar,
  })
}

export function useBorrarMuestreo() {
  const invalidar = useInvalidar()
  return useMutation({ mutationFn: (id: number) => borrarMuestreo(id), onSuccess: invalidar })
}

export function useMuestreo(muestreoId: MaybeRefOrGetter<number>) {
  return useQuery({
    queryKey: computed(() => [...CLAVE_MUESTREO, toValue(muestreoId), 'configuracion']),
    queryFn: () => getMuestreo(toValue(muestreoId)),
    enabled: valido(muestreoId),
  })
}

export function useGuardarMuestreo(muestreoId: MaybeRefOrGetter<number>) {
  const invalidar = useInvalidar()
  return useMutation({
    mutationFn: (body: MuestreoGuardar) => guardarMuestreo(toValue(muestreoId), body),
    onSuccess: invalidar,
  })
}

/**
 * La población para mostrar: la página y, desde el 2026-10-02, la búsqueda, el filtro y el orden. Mientras llega la
 * página nueva se sigue viendo la anterior (`placeholderData`), así la tabla no parpadea al escribir.
 */
export function usePoblacion(muestreoId: MaybeRefOrGetter<number>, vista: MaybeRefOrGetter<VistaPoblacion>) {
  return useQuery({
    queryKey: computed(() => [...CLAVE_MUESTREO, toValue(muestreoId), 'poblacion', { ...toValue(vista) }]),
    queryFn: () => getPoblacion(toValue(muestreoId), toValue(vista)),
    enabled: valido(muestreoId),
    placeholderData: (anterior) => anterior,
  })
}

/** Por fase: la vista previa no guarda nada y no necesita muestreo. */
export function useVistaPreviaPoblacion(faseId: MaybeRefOrGetter<number>) {
  return useMutation({
    mutationFn: ({
      archivo,
      hoja,
      desdeFila,
    }: {
      archivo: File
      hoja?: number | null
      desdeFila?: number | null
    }) => vistaPreviaPoblacion(toValue(faseId), archivo, hoja, desdeFila),
  })
}

export function useImportarPoblacion(muestreoId: MaybeRefOrGetter<number>) {
  const invalidar = useInvalidar()
  return useMutation({
    mutationFn: (args: ImportarPoblacionArgs) => importarPoblacion(toValue(muestreoId), args),
    onSuccess: invalidar,
  })
}

export function useGuardarPartidasEspecificas(muestreoId: MaybeRefOrGetter<number>) {
  const invalidar = useInvalidar()
  return useMutation({
    mutationFn: (ids: number[]) => guardarPartidasEspecificas(toValue(muestreoId), ids),
    onSuccess: invalidar,
  })
}

export function useObservaciones(muestreoId: MaybeRefOrGetter<number>, habilitado: MaybeRefOrGetter<boolean> = true) {
  return useQuery({
    queryKey: computed(() => [...CLAVE_MUESTREO, toValue(muestreoId), 'observaciones']),
    queryFn: () => getObservaciones(toValue(muestreoId)),
    enabled: computed(() => valido(muestreoId).value && toValue(habilitado)),
  })
}

export function useResultadoMuestreo(muestreoId: MaybeRefOrGetter<number>) {
  return useQuery({
    queryKey: computed(() => [...CLAVE_MUESTREO, toValue(muestreoId), 'resultado']),
    queryFn: () => getResultado(toValue(muestreoId)),
    enabled: valido(muestreoId),
  })
}

export function useEjecutarMuestreo(muestreoId: MaybeRefOrGetter<number>) {
  const invalidar = useInvalidar()
  return useMutation({ mutationFn: () => ejecutarMuestreo(toValue(muestreoId)), onSuccess: invalidar })
}
