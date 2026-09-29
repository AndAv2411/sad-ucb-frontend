import { computed, toValue, type MaybeRefOrGetter } from 'vue'
import { useMutation, useQuery, useQueryClient } from '@tanstack/vue-query'
import {
  confirmarMuestreo,
  ejecutarMuestreo,
  getConfiguracion,
  getPoblacion,
  getResultado,
  getRevisionPoblacion,
  guardarConfiguracion,
  guardarPartidasEspecificas,
  importarPoblacion,
  vistaPreviaPoblacion,
  type ConfiguracionMuestreo,
  type ImportarPoblacionArgs,
} from '@/api/muestreo'

export const CLAVE_MUESTREO = ['muestreo'] as const

const habilitado = (faseId: MaybeRefOrGetter<number>) =>
  computed(() => Number.isInteger(toValue(faseId)) && toValue(faseId) > 0)

const claveDe = (faseId: MaybeRefOrGetter<number>, ...resto: unknown[]) =>
  computed(() => [...CLAVE_MUESTREO, toValue(faseId), ...resto])

export function usePoblacion(faseId: MaybeRefOrGetter<number>, pagina: MaybeRefOrGetter<number>) {
  return useQuery({
    queryKey: computed(() => [...CLAVE_MUESTREO, toValue(faseId), 'poblacion', toValue(pagina)]),
    queryFn: () => getPoblacion(toValue(faseId), { page: toValue(pagina), size: 20 }),
    enabled: habilitado(faseId),
  })
}

export function useConfiguracionMuestreo(faseId: MaybeRefOrGetter<number>) {
  return useQuery({
    queryKey: claveDe(faseId, 'configuracion'),
    queryFn: () => getConfiguracion(toValue(faseId)),
    enabled: habilitado(faseId),
  })
}

/**
 * La revisión aritmética de la población. Depende de la población **y** del cuestionario —el intervalo
 * sale de ahí—, así que cuelga de la clave de la fase y se invalida con todo lo demás.
 */
export function useRevisionPoblacion(faseId: MaybeRefOrGetter<number>) {
  return useQuery({
    queryKey: claveDe(faseId, 'revision'),
    queryFn: () => getRevisionPoblacion(toValue(faseId)),
    enabled: habilitado(faseId),
  })
}

export function useResultadoMuestreo(faseId: MaybeRefOrGetter<number>) {
  return useQuery({
    queryKey: claveDe(faseId, 'resultado'),
    queryFn: () => getResultado(toValue(faseId)),
    enabled: habilitado(faseId),
  })
}

/**
 * Todo lo que toca la población o la configuración invalida **toda** la clave
 * de la fase: importar reinicia la muestra, y ejecutar cambia el resultado y
 * también el intervalo y el tamaño que viven en la configuración.
 */
function useInvalidarTodo(faseId: MaybeRefOrGetter<number>) {
  const qc = useQueryClient()
  return () => qc.invalidateQueries({ queryKey: [...CLAVE_MUESTREO, toValue(faseId)] })
}

/** No persiste nada: solo lee el archivo para armar el mapeo. */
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

export function useImportarPoblacion(faseId: MaybeRefOrGetter<number>) {
  const invalidar = useInvalidarTodo(faseId)
  return useMutation({
    mutationFn: (args: ImportarPoblacionArgs) => importarPoblacion(toValue(faseId), args),
    onSuccess: invalidar,
  })
}

export function useGuardarPartidasEspecificas(faseId: MaybeRefOrGetter<number>) {
  const invalidar = useInvalidarTodo(faseId)
  return useMutation({
    mutationFn: (ids: number[]) => guardarPartidasEspecificas(toValue(faseId), ids),
    onSuccess: invalidar,
  })
}

export function useGuardarConfiguracionMuestreo(faseId: MaybeRefOrGetter<number>) {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (body: ConfiguracionMuestreo) => guardarConfiguracion(toValue(faseId), body),
    onSuccess: (data) => {
      // El `PUT` devuelve el objeto en memoria, no lo persistido. Acá coincide
      // porque los montos son `NUMERIC(_,2)` y ya se mandan con dos decimales;
      // donde no coincidía era en materialidad, que por eso relee.
      qc.setQueryData([...CLAVE_MUESTREO, toValue(faseId), 'configuracion'], data)
    },
  })
}

export function useEjecutarMuestreo(faseId: MaybeRefOrGetter<number>) {
  const invalidar = useInvalidarTodo(faseId)
  return useMutation({ mutationFn: () => ejecutarMuestreo(toValue(faseId)), onSuccess: invalidar })
}

export function useConfirmarMuestreo(faseId: MaybeRefOrGetter<number>) {
  const invalidar = useInvalidarTodo(faseId)
  return useMutation({ mutationFn: () => confirmarMuestreo(toValue(faseId)), onSuccess: invalidar })
}
