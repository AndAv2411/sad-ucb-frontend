<script setup lang="ts">
import Skeleton from 'primevue/skeleton'

/**
 * El hueco de una lista de personas o de documentos: un círculo o icono a la
 * izquierda, dos líneas de texto de largo desparejo a la derecha.
 *
 * Es la forma del equipo del proyecto, las invitaciones, las notificaciones y
 * las tarjetas del diccionario. El largo desparejo de la segunda línea no es
 * capricho: dos rectángulos idénticos se leen como una tabla, y estas listas
 * no lo son.
 */
withDefaults(defineProps<{ filas?: number; conAvatar?: boolean }>(), {
  filas: 3,
  conAvatar: true,
})
</script>

<template>
  <div class="flex flex-col gap-3 mt-2" aria-hidden="true">
    <div v-for="n in filas" :key="n" class="flex items-center gap-3">
      <Skeleton v-if="conAvatar" shape="circle" size="2.25rem" class="shrink-0" />
      <div class="flex-1 min-w-0 flex flex-col gap-1.5">
        <Skeleton height="0.85rem" :width="n % 2 ? '55%' : '70%'" />
        <Skeleton height="0.7rem" :width="n % 2 ? '35%' : '45%'" />
      </div>
    </div>
  </div>
</template>
