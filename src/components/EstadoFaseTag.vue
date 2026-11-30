<script setup lang="ts">
import { ref, watch } from 'vue'
import Tag from 'primevue/tag'
import { etiquetaEstadoFase, severidadEstadoFase, type EstadoFase } from '@/types/domain'

/**
 * `estado === null` no es "sin dato": es el estado inicial "Por iniciar".
 * Por eso siempre se pinta un tag, nunca se omite.
 */
const props = defineProps<{
  estado: EstadoFase
  /**
   * Resaltar brevemente cuando el estado cambie.
   *
   * Solo se enciende donde el cambio **es la noticia**: el encabezado de la
   * sub-fase, después de preparar, aprobar u observar. En un listado, donde el
   * tag es un dato más entre muchos, un destello sería ruido.
   */
  destacarCambios?: boolean
}>()

/**
 * Por qué existe esto.
 *
 * Aprobar una fase confirma por tres vías, y **ninguna coincide con las otras
 * en el tiempo**: el diálogo se cierra, sale un toast, y el tag cambia de color
 * recién cuando vuelve el refetch. El toast aparece arriba a la derecha, lejos
 * del tag. Quien está mirando el botón que acaba de pulsar puede perfectamente
 * no ver ninguna de las tres cosas y quedarse sin saber si su acción surtió
 * efecto — sobre todo en la transición que más importa, que es irreversible.
 *
 * El resaltado dura 300 ms y solo llama la atención sobre el dato que cambió.
 */
const destacando = ref(false)
let temporizador: ReturnType<typeof setTimeout> | undefined

watch(
  () => props.estado,
  (nuevo, anterior) => {
    // `anterior === undefined` es el primer render, no un cambio: sin esto la
    // pantalla destellaría sola al cargar.
    if (!props.destacarCambios || anterior === undefined || nuevo === anterior) return
    clearTimeout(temporizador)
    // Se apaga y se vuelve a encender para que la animación se reinicie si dos
    // cambios llegan seguidos.
    destacando.value = false
    requestAnimationFrame(() => {
      destacando.value = true
      temporizador = setTimeout(() => (destacando.value = false), 400)
    })
  },
)
</script>

<template>
  <span :class="destacando ? 'destacar inline-flex' : 'inline-flex'">
    <!-- «En proceso», en morado como en los gráficos (estilo-marca.css, 2026-11-30). -->
    <Tag
      :value="etiquetaEstadoFase(estado)"
      :severity="severidadEstadoFase(estado)"
      :class="estado === 'EN_PROCESO' ? 'tag-en-proceso' : undefined"
    />
  </span>
</template>
