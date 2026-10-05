<script setup lang="ts">
import { computed } from 'vue'
import NumeroAnimado from '@/components/NumeroAnimado.vue'
import { tramosDeAvance } from '@/lib/proyectos'
import type { EstadoFase } from '@/types/domain'

/**
 * El avance del proyecto en un anillo (2026-10-02, pedido del autor: algo «llamativo»): un tramo por estado de
 * sub-fase, en los mismos colores del filo de cada sub-fase, con el porcentaje **aprobado** en el centro —la misma
 * medida que el progreso del listado (`progresoProyecto`)— y la leyenda al lado.
 *
 * El anillo es decorativo (`aria-hidden`): lo que dice está entero en la leyenda y en el porcentaje.
 */
const props = defineProps<{ fases: { estado: EstadoFase }[] }>()

const tramos = computed(() => tramosDeAvance(props.fases))
const total = computed(() => props.fases.length)
const aprobadas = computed(() => props.fases.filter((f) => f.estado === 'APROBADO').length)
const porcentaje = computed(() => (total.value ? Math.floor((aprobadas.value / total.value) * 100) : 0))

/**
 * Cada tramo como un trazo del círculo de largo 100 (radio 15,9155), empezando arriba. Entre tramos queda un hueco
 * chico para que se distingan dos colores vecinos.
 */
const HUECO = 0.8
const trazos = computed(() => {
  const hueco = tramos.value.length > 1 ? HUECO : 0
  let acumulado = 0
  return tramos.value.map((t) => {
    const largo = (t.cantidad / Math.max(1, total.value)) * 100
    const trazo = {
      clave: t.estado ?? 'POR_INICIAR',
      dasharray: `${Math.max(0, largo - hueco)} ${100 - Math.max(0, largo - hueco)}`,
      dashoffset: 25 - acumulado,
    }
    acumulado += largo
    return trazo
  })
})
</script>

<template>
  <div class="flex flex-wrap items-center gap-x-6 gap-y-4" data-testid="anillo-avance">
    <div class="relative size-32 shrink-0">
      <svg viewBox="0 0 36 36" class="size-full" aria-hidden="true">
        <circle cx="18" cy="18" r="15.9155" class="anillo-fondo" fill="none" stroke-width="3.6" />
        <circle
          v-for="t in trazos"
          :key="t.clave"
          cx="18"
          cy="18"
          r="15.9155"
          fill="none"
          stroke-width="3.6"
          class="anillo-tramo"
          :class="`tramo-${t.clave}`"
          :stroke-dasharray="t.dasharray"
          :stroke-dashoffset="t.dashoffset"
        />
      </svg>
      <div class="absolute inset-0 flex flex-col items-center justify-center text-center">
        <span class="text-2xl leading-none font-extrabold text-surface-900 dark:text-surface-0">
          <NumeroAnimado :valor="porcentaje" />%
        </span>
        <span class="mt-1 text-xs texto-secundario">aprobado</span>
      </div>
    </div>

    <div class="min-w-0 flex-1">
      <p class="text-sm font-semibold text-surface-900 dark:text-surface-0">
        {{ total }} sub-fases · {{ aprobadas }} aprobada{{ aprobadas === 1 ? '' : 's' }}
      </p>
      <ul class="mt-2.5 flex flex-wrap gap-2">
        <li
          v-for="t in tramos"
          :key="t.estado ?? 'POR_INICIAR'"
          class="flex items-center gap-2 rounded-full bg-surface-50 py-1 pr-1 pl-2.5 text-sm ring-1 ring-surface-200 dark:bg-surface-800 dark:ring-surface-700"
        >
          <span class="punto-tramo" :class="`tramo-${t.estado ?? 'POR_INICIAR'}`" aria-hidden="true" />
          {{ t.etiqueta }}
          <span
            class="min-w-6 rounded-full bg-surface-0 px-1.5 text-center text-xs font-bold tabular-nums text-surface-900 dark:bg-surface-900 dark:text-surface-0"
          >
            {{ t.cantidad }}
          </span>
        </li>
      </ul>
    </div>
  </div>
</template>
