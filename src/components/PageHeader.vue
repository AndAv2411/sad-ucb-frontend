<script setup lang="ts">
defineProps<{ titulo: string; subtitulo?: string }>()
</script>

<template>
  <div class="flex items-start justify-between gap-4 mb-5">
    <div>
      <h1 class="text-xl font-semibold text-surface-900 dark:text-surface-0">{{ titulo }}</h1>
      <p v-if="subtitulo" class="text-sm text-surface-600 dark:text-surface-400 mt-0.5">{{ subtitulo }}</p>
    </div>
    <div class="shrink-0 flex items-center gap-3">
      <slot name="acciones" />
    </div>
  </div>
</template>
