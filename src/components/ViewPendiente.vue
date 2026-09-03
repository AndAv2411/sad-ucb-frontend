<script setup lang="ts">
/**
 * Placeholder para vistas todavia no implementadas.
 * Deja anotado que endpoints/pantallas del backend cubre cada una.
 */
defineProps<{ titulo: string; nota?: string }>()
</script>

<template>
  <div
    class="border border-dashed border-surface-300 dark:border-surface-700 rounded-lg p-8 text-center"
  >
    <i class="pi pi-wrench text-3xl text-surface-400" />
    <h2 class="mt-3 font-medium text-surface-700 dark:text-surface-200">{{ titulo }}</h2>
    <p v-if="nota" class="mt-1 text-sm text-surface-500 max-w-prose mx-auto">{{ nota }}</p>
    <slot />
  </div>
</template>
