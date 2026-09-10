<script setup lang="ts" generic="T">
import { computed } from 'vue'
import type { UseQueryReturnType } from '@tanstack/vue-query'
import ProgressSpinner from 'primevue/progressspinner'
import ErrorDeCarga from '@/components/ErrorDeCarga.vue'
import EstadoVacio from '@/components/EstadoVacio.vue'

/**
 * Envuelve el resultado de un `useQuery` de TanStack Query y renderiza el
 * estado correcto sin repetir spinner/mensaje/empty en cada vista.
 *
 *   <QueryState :query="q" v-slot="{ data }"> ...usar data... </QueryState>
 *
 * Con slots nombrados hay que usar `<template #default="{ data }">`.
 *
 * **Sobre el estado de carga:** el slot `#loading` existe para poner un
 * esqueleto con la forma de lo que va a aparecer, que es bastante mejor que un
 * spinner —el contenido no salta, porque el hueco ya tenía su altura—. El
 * spinner queda como valor por defecto para los casos en que la forma no se
 * conoce de antemano: un esqueleto que no coincide con lo que llega es peor
 * que no poner ninguno.
 */
const props = defineProps<{
  query: UseQueryReturnType<T, unknown>
  /** Considera "vacío" el resultado (además del slot `#empty`). */
  vacio?: (data: T) => boolean
}>()

const pendiente = computed(() => props.query.isPending.value)
const conError = computed(() => props.query.isError.value)
const datos = computed(() => props.query.data.value as T)
const estaVacio = computed(
  () => !pendiente.value && !conError.value && !!props.vacio?.(datos.value),
)
</script>

<template>
  <div v-if="pendiente" class="flex justify-center py-12">
    <slot name="loading"><ProgressSpinner style="width: 2.5rem; height: 2.5rem" /></slot>
  </div>

  <div v-else-if="conError">
    <slot name="error" :error="query.error.value" :retry="query.refetch">
      <ErrorDeCarga :consulta="query" />
    </slot>
  </div>

  <div v-else-if="estaVacio">
    <slot name="empty">
      <EstadoVacio icono="pi pi-inbox" titulo="Sin datos todavía" />
    </slot>
  </div>

  <slot v-else :data="datos" />
</template>
