import { computed, toValue, type MaybeRefOrGetter } from 'vue'
import { useMutation, useQuery, useQueryClient } from '@tanstack/vue-query'
import {
  desmarcarApartado,
  getMarcasApartados,
  marcarApartado,
  type MarcaApartado,
} from '@/api/apartados'

export const CLAVE_MARCAS_APARTADOS = ['apartados'] as const

/** Las marcas de «Completo» de los apartados de una sub-fase (V46). */
export function useMarcasApartados(faseId: MaybeRefOrGetter<number>) {
  return useQuery({
    queryKey: computed(() => [...CLAVE_MARCAS_APARTADOS, toValue(faseId)]),
    queryFn: () => getMarcasApartados(toValue(faseId)),
    enabled: computed(() => Number.isInteger(toValue(faseId)) && toValue(faseId) > 0),
  })
}

/** Marcar y desmarcar. Cada una deja la caché como queda en el backend, sin volver a pedir la lista. */
export function useCambiarMarcaApartado(faseId: MaybeRefOrGetter<number>) {
  const qc = useQueryClient()
  const clave = () => [...CLAVE_MARCAS_APARTADOS, toValue(faseId)]
  const marcar = useMutation({
    mutationFn: (v: { clave: string; huella: string }) => marcarApartado(toValue(faseId), v.clave, v.huella),
    onSuccess: (marca) =>
      qc.setQueryData<MarcaApartado[]>(clave(), (antes = []) => [
        ...antes.filter((m) => m.clave !== marca.clave),
        marca,
      ]),
  })
  const desmarcar = useMutation({
    mutationFn: (claveApartado: string) => desmarcarApartado(toValue(faseId), claveApartado),
    onSuccess: (_, claveApartado) =>
      qc.setQueryData<MarcaApartado[]>(clave(), (antes = []) => antes.filter((m) => m.clave !== claveApartado)),
  })
  return { marcar, desmarcar }
}
