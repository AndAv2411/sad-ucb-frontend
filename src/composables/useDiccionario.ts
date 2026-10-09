import { computed, toValue, type MaybeRefOrGetter } from 'vue'
import { useMutation, useQuery, useQueryClient } from '@tanstack/vue-query'
import {
  actualizarDocumento,
  borrarDocumento,
  cambiarUsosIa,
  crearDocumento,
  estadoBaseIa,
  incorporarAIa,
  listarDiccionario,
  listarUsosIa,
  retirarDeIa,
} from '@/api/diccionario'
import type { DocumentoEditado, NuevoDocumento } from '@/api/diccionario'
import type { CategoriaDiccionario } from '@/types/domain'

export const CLAVE_DICCIONARIO = ['diccionario'] as const

/**
 * El diccionario es del sistema, no de un proyecto: la misma lista para todos.
 * `staleTime` alto porque cambia muy de vez en cuando —solo un ADMINISTRADOR lo
 * edita— y se visita desde el menú una y otra vez.
 */
export function useDiccionario(categoria: MaybeRefOrGetter<CategoriaDiccionario | null>) {
  return useQuery({
    queryKey: computed(() => [...CLAVE_DICCIONARIO, toValue(categoria) ?? 'todas']),
    queryFn: () => listarDiccionario(toValue(categoria)),
    staleTime: 5 * 60 * 1000,
  })
}

export function useCrearDocumento() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (body: NuevoDocumento) => crearDocumento(body),
    // Invalida las tres variantes (todas / DOCUMENTO / VIDEO) por prefijo: el
    // alta cambia el contenido de la que esté activa y de la lista completa.
    onSuccess: () => qc.invalidateQueries({ queryKey: CLAVE_DICCIONARIO }),
  })
}

export function useActualizarDocumento() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: ({ id, datos }: { id: number; datos: DocumentoEditado }) =>
      actualizarDocumento(id, datos),
    onSuccess: () => qc.invalidateQueries({ queryKey: CLAVE_DICCIONARIO }),
  })
}

export function useBorrarDocumento() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (id: number) => borrarDocumento(id),
    onSuccess: () => qc.invalidateQueries({ queryKey: CLAVE_DICCIONARIO }),
  })
}

/**
 * Incorporar y retirar de la base de la IA. Invalidan el listado **también
 * cuando fallan**: un 503 deja el documento en `ERROR` del lado del servidor, y
 * la tarjeta tiene que mostrarlo.
 */
/**
 * El estado de la base de la IA (2026-10-08). La clave cuelga de la del diccionario: incorporar, retirar o borrar
 * un documento la invalida sola. Sin reintentos: si la IA no está, se dice y listo.
 */
export function useEstadoBaseIa(habilitado: MaybeRefOrGetter<boolean>) {
  return useQuery({
    queryKey: [...CLAVE_DICCIONARIO, 'ia', 'base'],
    queryFn: estadoBaseIa,
    enabled: computed(() => toValue(habilitado)),
    retry: false,
  })
}

/** El catálogo de usos de la IA (V60). Cambia solo con una versión nueva del backend. */
export function useUsosIa(habilitado: MaybeRefOrGetter<boolean> = true) {
  return useQuery({
    queryKey: [...CLAVE_DICCIONARIO, 'ia', 'usos'],
    queryFn: listarUsosIa,
    enabled: computed(() => toValue(habilitado)),
    staleTime: 60 * 60 * 1000,
  })
}

export function useCambiarUsosIa() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: ({ id, usos }: { id: number; usos: string[] }) => cambiarUsosIa(id, usos),
    onSuccess: () => qc.invalidateQueries({ queryKey: CLAVE_DICCIONARIO }),
  })
}

export function useIncorporarAIa() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (id: number) => incorporarAIa(id),
    onSettled: () => qc.invalidateQueries({ queryKey: CLAVE_DICCIONARIO }),
  })
}

export function useRetirarDeIa() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (id: number) => retirarDeIa(id),
    onSettled: () => qc.invalidateQueries({ queryKey: CLAVE_DICCIONARIO }),
  })
}
