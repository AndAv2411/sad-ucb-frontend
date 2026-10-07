<script setup lang="ts">
import { computed } from 'vue'
import { textoConteoTareas, type ConteoTareas } from '@/lib/notas'

/**
 * Cuántas tareas pendientes tienes en un proyecto o una sub-fase (B5, 2026-10-06): naranja, o roja si alguna venció.
 * El conteo va siempre en palabras, no solo en color. `corta` deja solo el número (en la lista de sub-fases).
 */
const props = defineProps<{ conteo: ConteoTareas; corta?: boolean }>()

const texto = computed(() => textoConteoTareas(props.conteo))
</script>

<template>
  <span
    class="etiqueta-tareas"
    :class="{ 'con-vencidas': conteo.vencidas > 0 }"
    :title="corta ? `Tienes ${texto}` : undefined"
    data-testid="etiqueta-tareas"
  >
    <i class="pi pi-check-square text-[0.7rem]" aria-hidden="true" />
    <template v-if="corta">
      <span aria-hidden="true">{{ conteo.total }}</span>
      <span class="sr-only">Tienes {{ texto }}</span>
    </template>
    <span v-else>{{ texto }}</span>
  </span>
</template>
