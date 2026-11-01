import { computed, toValue, type MaybeRefOrGetter } from 'vue'
import { useQuery, useQueryClient } from '@tanstack/vue-query'
import { getUsoConsultasIa } from '@/api/fases'

const CLAVE_CONSULTAS_IA = ['consultas-ia'] as const

/**
 * Las consultas a la IA que le quedan al proyecto de una sub-fase. El límite es por proyecto: `refrescar` invalida las
 * de todas las sub-fases, porque una consulta en la 4.3 también gasta de la 5.1 y la 5.3.
 */
export function useUsoConsultasIa(faseId: MaybeRefOrGetter<number>) {
  const queryClient = useQueryClient()
  const consulta = useQuery({
    queryKey: computed(() => [...CLAVE_CONSULTAS_IA, toValue(faseId)]),
    queryFn: () => getUsoConsultasIa(toValue(faseId)),
  })
  const uso = computed(() => consulta.data.value)
  const agotadas = computed(() => !!uso.value && uso.value.limite > 0 && uso.value.restantes === 0)
  const refrescar = () => queryClient.invalidateQueries({ queryKey: CLAVE_CONSULTAS_IA })
  return { uso, agotadas, refrescar }
}
