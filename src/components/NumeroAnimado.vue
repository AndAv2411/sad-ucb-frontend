<script setup lang="ts">
import { onBeforeUnmount, onMounted, ref, watch } from 'vue'
import { prefiereMenosMovimiento, valorIntermedio } from '@/lib/animacion'

/**
 * Un número que **cuenta** hasta su valor al aparecer y al cambiar (2026-10-02, pedido del autor: algo «llamativo»):
 * los indicadores del panel y el avance del proyecto.
 *
 * Es la segunda excepción documentada al techo de 300 ms, junto al confeti: dura 700 ms porque más rápido no se llega
 * a ver contar. No bloquea nada (el número es solo lectura) y con `prefers-reduced-motion` aparece directamente.
 * El valor final va además en texto oculto, para que un lector de pantalla no lea un número a medio contar.
 */
const props = withDefaults(defineProps<{ valor: number; duracion?: number }>(), { duracion: 700 })

const mostrado = ref(props.valor)
let cuadro: number | undefined

function detener() {
  if (cuadro !== undefined) cancelAnimationFrame(cuadro)
  cuadro = undefined
}

function animar(desde: number, hasta: number) {
  detener()
  if (desde === hasta || prefiereMenosMovimiento() || typeof requestAnimationFrame !== 'function') {
    mostrado.value = hasta
    return
  }
  const inicio = performance.now()
  const paso = (ahora: number) => {
    const progreso = (ahora - inicio) / props.duracion
    mostrado.value = valorIntermedio(desde, hasta, progreso)
    cuadro = progreso < 1 ? requestAnimationFrame(paso) : undefined
  }
  cuadro = requestAnimationFrame(paso)
}

onMounted(() => animar(0, props.valor))
watch(
  () => props.valor,
  (nuevo) => animar(mostrado.value, nuevo),
)
onBeforeUnmount(detener)
</script>

<template>
  <span class="tabular-nums" aria-hidden="true">{{ mostrado }}</span><span class="sr-only">{{ valor }}</span>
</template>
