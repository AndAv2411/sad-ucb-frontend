<script setup lang="ts">
import Skeleton from 'primevue/skeleton'

/**
 * El hueco de una tabla o de un listado de filas mientras carga.
 *
 * Sirve para riesgos (4.3), evidencias, versiones del MPA, el resultado del
 * muestreo y los listados de proyectos y usuarios: todos son la misma forma
 * —una cabecera y N filas de altura pareja—, así que el esqueleto es honesto
 * en todos.
 *
 * `filas` por defecto en 3: suficiente para que se lea como una tabla, y pocas
 * como para no prometer más contenido del que puede haber.
 */
withDefaults(
  defineProps<{
    filas?: number
    /** Dibuja la fila de cabecera. Se apaga para listas sin encabezado. */
    conCabecera?: boolean
  }>(),
  { filas: 3, conCabecera: true },
)
</script>

<template>
  <div class="flex flex-col gap-2 mt-2" aria-hidden="true">
    <Skeleton v-if="conCabecera" height="2rem" class="mb-1" />
    <Skeleton v-for="n in filas" :key="n" height="2.75rem" />
  </div>
</template>
