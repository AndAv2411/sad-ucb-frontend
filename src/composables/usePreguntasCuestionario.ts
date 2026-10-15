import { computed, toValue, type MaybeRefOrGetter } from 'vue'
import { useMutation, useQuery, useQueryClient } from '@tanstack/vue-query'
import {
  agregarDesdeBanco,
  aprobarPregunta,
  borrarPregunta,
  borrarSeccion,
  crearPregunta,
  crearSeccion,
  editarPregunta,
  listarPreguntas,
  listarSecciones,
  ordenarCiclo,
  rechazarPregunta,
  renombrarSeccion,
  type OrdenCiclo,
  type PreguntaCuestionario,
  type SeccionCuestionario,
} from '@/api/preguntasCuestionario'
import { aplicarOrden } from '@/lib/cuestionario'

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
    mutationFn: (body: { cicloId: number | null; texto: string; seccionId?: number | null }) =>
      crearPregunta(toValue(faseId), body),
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

// --- Secciones y orden (V61, P3 y P4) ----------------------------------------------------------------------------

/** Las secciones de la 3.1; borrar un ciclo las borra en el servidor (`useBorrarCiclo` invalida esta clave). */
export const CLAVE_SECCIONES = ['secciones-cuestionario'] as const

/** Una sola consulta por sub-fase: cada bloque de preguntas la comparte y se queda con las de su ciclo. */
export function useSeccionesCuestionario(faseId: MaybeRefOrGetter<number>, habilitar: MaybeRefOrGetter<boolean> = true) {
  return useQuery({
    queryKey: computed(() => [...CLAVE_SECCIONES, toValue(faseId)]),
    queryFn: () => listarSecciones(toValue(faseId)),
    enabled: computed(() => toValue(habilitar) && Number.isInteger(toValue(faseId)) && toValue(faseId) > 0),
  })
}

/** Una sección cambia lo que se ve de las preguntas (borrarla las deja sin sección): se invalidan las dos. */
function useInvalidarSecciones(faseId: MaybeRefOrGetter<number>) {
  const qc = useQueryClient()
  return () =>
    Promise.all([
      qc.invalidateQueries({ queryKey: [...CLAVE_SECCIONES, toValue(faseId)] }),
      qc.invalidateQueries({ queryKey: [...CLAVE_PREGUNTAS, toValue(faseId)] }),
    ])
}

export function useCrearSeccion(faseId: MaybeRefOrGetter<number>) {
  const invalidar = useInvalidarSecciones(faseId)
  return useMutation({
    mutationFn: (body: { cicloId: number | null; nombre: string }) => crearSeccion(toValue(faseId), body),
    onSuccess: invalidar,
  })
}

export function useRenombrarSeccion(faseId: MaybeRefOrGetter<number>) {
  const invalidar = useInvalidarSecciones(faseId)
  return useMutation({
    mutationFn: ({ id, nombre, version }: { id: number; nombre: string; version: string }) =>
      renombrarSeccion(id, { nombre, version }),
    onSuccess: invalidar,
  })
}

export function useBorrarSeccion(faseId: MaybeRefOrGetter<number>) {
  const invalidar = useInvalidarSecciones(faseId)
  return useMutation({
    mutationFn: (id: number) => borrarSeccion(id),
    onSuccess: invalidar,
  })
}

/**
 * Reordenar un ciclo (V61). El orden nuevo se ve **antes** de que el servidor responda (arrastrar no puede esperar a la
 * red); si falla —un 409 «Orden desactualizado» porque alguien agregó o quitó algo—, se vuelve a pedir todo. Al
 * terminar se vuelve a pedir igual, para quedar con lo que guardó el servidor.
 */
export function useOrdenarCiclo(faseId: MaybeRefOrGetter<number>) {
  const qc = useQueryClient()
  const invalidar = useInvalidarSecciones(faseId)
  const clavePreguntas = () => [...CLAVE_PREGUNTAS, toValue(faseId)]
  const claveSecciones = () => [...CLAVE_SECCIONES, toValue(faseId)]
  return useMutation({
    mutationFn: (pedido: OrdenCiclo) => ordenarCiclo(toValue(faseId), pedido),
    onMutate: async (pedido) => {
      await Promise.all([
        qc.cancelQueries({ queryKey: clavePreguntas() }),
        qc.cancelQueries({ queryKey: claveSecciones() }),
      ])
      const preguntas = qc.getQueryData<PreguntaCuestionario[]>(clavePreguntas()) ?? []
      const secciones = qc.getQueryData<SeccionCuestionario[]>(claveSecciones()) ?? []
      const nuevo = aplicarOrden(preguntas, secciones, pedido)
      qc.setQueryData(clavePreguntas(), nuevo.preguntas)
      qc.setQueryData(claveSecciones(), nuevo.secciones)
    },
    onSettled: invalidar,
  })
}
