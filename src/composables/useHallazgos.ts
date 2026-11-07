import { computed, toValue, type MaybeRefOrGetter } from 'vue'
import { useMutation, useQuery, useQueryClient } from '@tanstack/vue-query'
import {
  aceptarHallazgo,
  actualizarHallazgo,
  borrarHallazgo,
  quitarArchivoHallazgo,
  rechazarHallazgo,
  subirArchivoHallazgo,
  vincularArchivoHallazgo,
  crearHallazgo,
  listarHallazgos,
  type ClasificacionHallazgo,
  type HallazgoCampos,
} from '@/api/hallazgos'

import { CLAVE_EVIDENCIAS } from '@/composables/useEvidencias'

export const CLAVE_HALLAZGOS = ['hallazgos'] as const

export function useHallazgos(proyectoId: MaybeRefOrGetter<number>) {
  return useQuery({
    queryKey: computed(() => [...CLAVE_HALLAZGOS, toValue(proyectoId)]),
    queryFn: () => listarHallazgos(toValue(proyectoId)),
    enabled: computed(() => Number.isInteger(toValue(proyectoId)) && toValue(proyectoId) > 0),
  })
}

export function useCrearHallazgo(proyectoId: MaybeRefOrGetter<number>) {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (body: HallazgoCampos & ClasificacionHallazgo) => crearHallazgo(toValue(proyectoId), body),
    onSuccess: () =>
      qc.invalidateQueries({ queryKey: [...CLAVE_HALLAZGOS, toValue(proyectoId)] }),
  })
}

export function useActualizarHallazgo(proyectoId: MaybeRefOrGetter<number>) {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: ({ id, body }: { id: number; body: HallazgoCampos & ClasificacionHallazgo & { version: string } }) =>
      actualizarHallazgo(id, body),
    onSuccess: () =>
      qc.invalidateQueries({ queryKey: [...CLAVE_HALLAZGOS, toValue(proyectoId)] }),
  })
}

export function useBorrarHallazgo(proyectoId: MaybeRefOrGetter<number>) {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (id: number) => borrarHallazgo(id),
    onSuccess: () =>
      qc.invalidateQueries({ queryKey: [...CLAVE_HALLAZGOS, toValue(proyectoId)] }),
  })
}

/** Aceptar (sin motivo) o rechazar (con motivo) un hallazgo (V64, P5). */
export function useRevisarHallazgo(proyectoId: MaybeRefOrGetter<number>) {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (v: { id: number; version: string; motivo?: string }) =>
      v.motivo == null ? aceptarHallazgo(v.id, v.version) : rechazarHallazgo(v.id, v.motivo, v.version),
    onSuccess: () => qc.invalidateQueries({ queryKey: [...CLAVE_HALLAZGOS, toValue(proyectoId)] }),
  })
}

/**
 * Los archivos de un hallazgo (V65, P6): subir, vincular o quitar. Vuelve a pedir los hallazgos y las evidencias (el
 * selector de archivos del proyecto las lee).
 */
export function useArchivosHallazgo(proyectoId: MaybeRefOrGetter<number>) {
  const qc = useQueryClient()
  const alTerminar = () =>
    Promise.all([
      qc.invalidateQueries({ queryKey: [...CLAVE_HALLAZGOS, toValue(proyectoId)] }),
      qc.invalidateQueries({ queryKey: CLAVE_EVIDENCIAS }),
    ])
  return {
    subir: useMutation({
      mutationFn: (v: { id: number; archivo: File }) => subirArchivoHallazgo(v.id, v.archivo),
      onSuccess: alTerminar,
    }),
    vincular: useMutation({
      mutationFn: (v: { id: number; evidenciaId: number }) => vincularArchivoHallazgo(v.id, v.evidenciaId),
      onSuccess: alTerminar,
    }),
    quitar: useMutation({
      mutationFn: (v: { id: number; evidenciaId: number }) => quitarArchivoHallazgo(v.id, v.evidenciaId),
      onSuccess: alTerminar,
    }),
  }
}
