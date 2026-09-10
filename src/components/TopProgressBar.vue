<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { useIsFetching } from '@tanstack/vue-query'
import { navegando } from '@/lib/progreso'

/**
 * Barra de progreso fina y arriba de todo, estilo GitHub/YouTube.
 * Se activa mientras navega una ruta o hay alguna query de TanStack Query en vuelo.
 */
const fetching = useIsFetching()
const activo = computed(() => navegando.value || fetching.value > 0)

const progreso = ref(0)
const visible = ref(false)
let timer: ReturnType<typeof setInterval> | undefined
let ocultarTimer: ReturnType<typeof setTimeout> | undefined

watch(
  activo,
  (on) => {
    clearInterval(timer)
    clearTimeout(ocultarTimer)
    if (on) {
      visible.value = true
      progreso.value = 8
      timer = setInterval(() => {
        // Avanza rápido al inicio y se frena cerca del 90%.
        const restante = 90 - progreso.value
        progreso.value += Math.max(0.4, restante * 0.06)
      }, 180)
    } else if (visible.value) {
      progreso.value = 100
      ocultarTimer = setTimeout(() => {
        visible.value = false
        progreso.value = 0
      }, 260)
    }
  },
  { flush: 'post' },
)
</script>

<template>
  <!--
    `aria-hidden` sin `role="progressbar"`: los dos juntos se contradicen —se
    declaraba una barra de progreso y acto seguido se la escondía del árbol de
    accesibilidad—. Es decorativa a propósito: quien usa un lector de pantalla
    se entera de que algo está cargando por el contenido, no por esta línea de
    2 px. Anunciar un progreso que además es falso (avanza por tiempo, no por
    trabajo hecho) sería peor que no anunciar nada.
  -->
  <div
    v-show="visible"
    class="fixed inset-x-0 top-0 z-[9999] h-0.5 bg-transparent pointer-events-none"
    aria-hidden="true"
  >
    <!--
      La opacidad va **dentro** de la transición. Antes solo se transicionaba el
      ancho, así que al llegar al 100 % la barra no se desvanecía: desaparecía
      de un corte seco.
    -->
    <div
      class="h-full bg-primary-500 transition-[width,opacity] duration-200 ease-out"
      :style="{ width: progreso + '%', opacity: progreso === 100 ? 0 : 1 }"
    />
  </div>
</template>
