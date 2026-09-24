import { computed, toValue, type MaybeRefOrGetter } from 'vue'
import { useMutation, useQuery, useQueryClient } from '@tanstack/vue-query'
import { getMaterialidad, guardarMaterialidad, type MaterialidadCampos } from '@/api/materialidad'
import { useIndiceFases } from '@/composables/useFases'
import { fasePorCodigo } from '@/lib/fases'

export const CLAVE_MATERIALIDAD = ['materialidad'] as const

export function useMaterialidad(faseId: MaybeRefOrGetter<number>) {
  return useQuery({
    queryKey: computed(() => [...CLAVE_MATERIALIDAD, toValue(faseId)]),
    queryFn: () => getMaterialidad(toValue(faseId)),
    enabled: computed(() => Number.isInteger(toValue(faseId)) && toValue(faseId) > 0),
  })
}

/**
 * Guarda la materialidad y **relee del servidor**, en vez de sembrar la caché
 * con la respuesta del `PUT`.
 *
 * Cuesta una petición más y vale la pena: **el `PUT` no devuelve lo que quedó
 * guardado**, devuelve el objeto que el backend tenía en memoria antes de que
 * la base recortara nada. Y acá la base recorta de verdad —
 * `porcentaje_seleccionado` y `porcentaje_desempeno` son `NUMERIC(5,2)` sobre un
 * valor que viaja en **fracción**, así que solo entran porcentajes enteros:
 * 1,5 % se guarda como 0.02, o sea 2 %.
 *
 * Verificado el 2026-09-09 releyendo con `GET`: 1,5 → 2 · 0,5 → 1 · 2,5 → 3 ·
 * 0,75 → 1. Sembrando la caché con el eco, la pantalla seguía mostrando 1,5 %
 * después de guardar y el desvío solo aparecía al recargar la página, en otra
 * sesión, o en el documento del MPA. Ahora el número que se ve es el que está.
 *
 * **El arreglo de fondo es del backend** (esas columnas necesitan `NUMERIC(5,4)`,
 * o guardar puntos en vez de fracción) y está pedido. Mientras tanto, al menos
 * no se miente sobre lo que se guardó.
 */
export function useGuardarMaterialidad(faseId: MaybeRefOrGetter<number>) {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (body: MaterialidadCampos) => guardarMaterialidad(toValue(faseId), body),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: [...CLAVE_MATERIALIDAD, toValue(faseId)] })
    },
  })
}

/**
 * La materialidad de la sub-fase 4.1 del proyecto, para que 4.2 sugiera la de ejecución. `null` mientras
 * se carga, si 4.1 todavía no tiene nada, o sin `proyectoId`.
 *
 * Devuelve el objeto entero y no un monto suelto (2026-09-23): la sugerencia es **específica de la cuenta
 * → de desempeño → global**, así que 4.2 necesita los tres escalones y la lista de cuentas para elegir.
 *
 * El id de 4.1 no se puede adivinar: se saca del índice de fases, igual que la sugerencia de riesgo de
 * 4.3. Las dos consultas quedan en la caché de TanStack Query, así que si 4.1 ya se abrió no hay
 * pedido nuevo.
 */
export function useMaterialidad41(proyectoId: MaybeRefOrGetter<number | undefined>) {
  const indice = useIndiceFases(() => toValue(proyectoId) ?? 0)
  const fase41 = computed(() => fasePorCodigo(indice.data.value, '4.1'))
  const materialidad = useMaterialidad(() => fase41.value?.id ?? 0)
  return computed(() => materialidad.data.value ?? null)
}
