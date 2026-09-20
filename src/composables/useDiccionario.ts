import { computed, toValue, type MaybeRefOrGetter } from 'vue'
import { useMutation, useQuery, useQueryClient } from '@tanstack/vue-query'
import {
  borrarDocumento,
  crearDocumento,
  incorporarAIa,
  listarDiccionario,
  retirarDeIa,
} from '@/api/diccionario'
import type { NuevoDocumento } from '@/api/diccionario'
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
