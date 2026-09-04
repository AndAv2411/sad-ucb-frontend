<script setup lang="ts" generic="T">
import { computed } from 'vue'
import type { UseQueryReturnType } from '@tanstack/vue-query'
import ProgressSpinner from 'primevue/progressspinner'
import Message from 'primevue/message'
import Button from 'primevue/button'
import { mensajeError } from '@/lib/errores'

/**
 * Envuelve el resultado de un `useQuery` de TanStack Query y renderiza el
 * estado correcto sin repetir spinner/mensaje/empty en cada vista.
 *
 *   <QueryState :query="q" v-slot="{ data }"> ...usar data... </QueryState>
 *
 * Con slots nombrados hay que usar `<template #default="{ data }">`.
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
      <Message severity="error" class="flex items-center justify-between gap-4">
        <span>{{ mensajeError(query.error.value) }}</span>
        <Button size="small" text label="Reintentar" @click="query.refetch()" />
      </Message>
    </slot>
  </div>

  <div v-else-if="estaVacio">
    <slot name="empty">
      <p class="text-sm text-surface-500 py-8 text-center">Sin datos todavía.</p>
    </slot>
  </div>

  <slot v-else :data="datos" />
</template>
