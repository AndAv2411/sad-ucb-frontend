<script setup lang="ts">
defineProps<{ titulo: string; subtitulo?: string }>()
</script>

<template>
  <div class="flex flex-wrap items-start justify-between gap-x-4 gap-y-3 mb-5">
    <!--
      La línea amarilla es el acento de la marca en cada pantalla (2026-09-28):
      repite la franja del encabezado y ata el título a la identidad UCB. Es
      decorativa —el título se lee igual sin ella—, así que no necesita el
      contraste de un texto.
    -->
    <div class="min-w-0 border-l-4 border-amarillo-400 pl-3">
      <h1 class="break-words text-xl font-semibold text-surface-900 dark:text-surface-0">
        {{ titulo }}
      </h1>
      <p v-if="subtitulo" class="text-sm text-surface-600 dark:text-surface-400 mt-0.5">
        {{ subtitulo }}
      </p>
    </div>
    <!-- Si no entran al lado del título (un celular), las acciones bajan a su propia línea. -->
    <div class="flex flex-wrap items-center gap-3">
      <slot name="acciones" />
    </div>
  </div>
</template>
