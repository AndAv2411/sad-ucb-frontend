<script setup lang="ts">
import { computed } from 'vue'
import ProgressBar from 'primevue/progressbar'
import { formatearDuracion } from '@/lib/formato'

/**
 * La espera de una consulta a la IA (2026-10-02, pedido del autor: algo «llamativo»). Con el modelo local, una
 * consulta tarda uno o dos minutos, y un texto con los segundos al lado se leía como una pantalla colgada.
 *
 * Lo que se muestra es **lo que el sistema hace de verdad** en cada consulta, sin inventar un avance: el contexto del
 * proyecto sale sin datos que identifiquen a la entidad (`EnmascaradoDelProyecto` del backend), la búsqueda es en las
 * normas incorporadas desde el diccionario, y el modelo redacta. La barra no tiene porcentaje porque el modelo no lo
 * informa.
 */
const props = defineProps<{
  /** Qué se está pidiendo, en una frase. */
  tarea: string
  /** Desde que empezó la consulta. */
  segundos: number
  /** Cuánto suele tardar, para la nota de abajo: «alrededor de un minuto». */
  estimado: string
}>()

const tiempo = computed(() => formatearDuracion(props.segundos))

const PASOS = [
  { icono: 'pi pi-shield', texto: 'Reúne lo cargado en el proyecto, sin datos que identifiquen a la entidad' },
  { icono: 'pi pi-book', texto: 'Busca en las normas incorporadas desde el diccionario' },
  { icono: 'pi pi-pencil', texto: 'El modelo redacta las sugerencias' },
]
</script>

<template>
  <div class="espera-ia" role="status">
    <div class="flex items-center gap-3">
      <span class="espera-ia-icono" aria-hidden="true"><i class="pi pi-sparkles" /></span>
      <div class="min-w-0 flex-1">
        <p class="font-semibold text-surface-900 dark:text-surface-0">La IA está trabajando</p>
        <p class="text-sm texto-secundario">{{ tarea }}</p>
      </div>
      <!-- El cronómetro lo lee la vista, no el lector de pantalla: anunciarlo cada segundo sería ruido. -->
      <span class="espera-ia-tiempo" aria-hidden="true" data-testid="tiempo-ia">{{ tiempo }}</span>
    </div>

    <ProgressBar mode="indeterminate" class="mt-4" style="height: 4px" />

    <ol class="mt-4 flex flex-col gap-2">
      <li v-for="p in PASOS" :key="p.texto" class="flex items-center gap-2.5 text-sm text-surface-700 dark:text-surface-200">
        <i :class="p.icono" class="text-xs text-primary-600 dark:text-primary-300" aria-hidden="true" />
        {{ p.texto }}
      </li>
    </ol>

    <p class="mt-4 text-xs texto-secundario">
      El modelo corre en este equipo y suele tardar {{ estimado }}. Puedes cerrar esta ventana: la consulta sigue y el
      resultado te espera al volver.
    </p>
  </div>
</template>
