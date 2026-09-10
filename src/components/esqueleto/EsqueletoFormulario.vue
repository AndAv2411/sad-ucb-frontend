<script setup lang="ts">
import Skeleton from 'primevue/skeleton'

/**
 * El hueco que ocupa un formulario de sub-fase mientras carga.
 *
 * Reemplaza al `<p>Cargando…</p>` de una línea que había en los cinco
 * formularios de fase. Ese párrafo era el salto de layout más repetido del
 * sistema: una línea de texto que un instante después se convertía en un
 * formulario de varios cientos de píxeles, empujando todo lo de abajo.
 *
 * La regla que sigue —y que vale para los tres esqueletos— es que **solo sirve
 * si imita la forma real de lo que va a aparecer**. Un esqueleto que no
 * coincide es peor que un spinner: promete una cosa y entrega otra.
 *
 * Por eso `campos` es un parámetro: cada sub-fase tiene su cantidad de campos
 * de texto, y quien lo usa sabe cuántos son.
 */
withDefaults(
  defineProps<{
    /** Cuántos bloques etiqueta + campo dibujar. */
    campos?: number
    /** Si el formulario termina con una lista hija (competidores, equipo…). */
    conLista?: boolean
  }>(),
  { campos: 3, conLista: false },
)
</script>

<template>
  <!--
    `aria-hidden` y `aria-busy` en el contenedor: para un lector de pantalla
    esto no es contenido, es la ausencia de contenido. Anunciar una docena de
    rectángulos grises no ayuda a nadie.
  -->
  <div class="flex flex-col gap-5 mt-2" aria-hidden="true">
    <div v-for="n in campos" :key="n" class="flex flex-col gap-1.5">
      <Skeleton width="9rem" height="0.9rem" />
      <Skeleton height="4.5rem" />
      <Skeleton width="60%" height="0.75rem" />
    </div>

    <div v-if="conLista" class="flex flex-col gap-3">
      <div class="flex items-center justify-between">
        <Skeleton width="11rem" height="1rem" />
        <Skeleton width="6rem" height="2rem" />
      </div>
      <Skeleton v-for="n in 2" :key="n" height="2.5rem" />
    </div>

    <div class="flex justify-end">
      <Skeleton width="7rem" height="2.5rem" />
    </div>
  </div>
</template>
