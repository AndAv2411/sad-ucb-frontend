<script setup lang="ts">
import { computed } from 'vue'
import { progresoProyecto } from '@/lib/proyectos'

/**
 * Progreso total de un proyecto: % de sub-fases aprobadas, con lo que está en
 * curso como tramo más claro de la misma barra (ver `progresoProyecto`).
 *
 * Barra propia y no `ProgressBar` de PrimeVue: esa admite un solo valor, y acá
 * hacen falta dos tramos.
 */
const props = defineProps<{
  fasesTotal: number
  fasesAprobadas: number
  fasesIniciadas: number
}>()

const p = computed(() => progresoProyecto(props))

/** Lo que anuncia un lector de pantalla: la barra sola no dice qué mide. */
const descripcion = computed(() => {
  const { aprobadas, enCurso, total } = p.value
  const base = `${aprobadas} de ${total} sub-fases aprobadas`
  return enCurso ? `${base}, ${enCurso} en curso` : base
})
</script>

<template>
  <div class="flex flex-col gap-1 min-w-32">
    <div class="flex items-baseline justify-between gap-2">
      <span class="text-sm font-semibold tabular-nums text-surface-900 dark:text-surface-0">
        {{ p.porcentaje }} %
      </span>
      <span class="text-xs tabular-nums text-surface-600 dark:text-surface-400">
        {{ p.aprobadas }}/{{ p.total }}
      </span>
    </div>
    <div
      role="progressbar"
      aria-valuemin="0"
      aria-valuemax="100"
      :aria-valuenow="p.porcentaje"
      :aria-valuetext="descripcion"
      :title="descripcion"
      class="flex h-1.5 w-full overflow-hidden rounded-full bg-surface-200 dark:bg-surface-700"
    >
      <div class="h-full bg-primary-500" :style="{ width: `${p.porcentaje}%` }" />
      <div
        class="h-full bg-primary-300 dark:bg-primary-800"
        :style="{ width: `${p.porcentajeEnCurso}%` }"
      />
    </div>
  </div>
</template>
