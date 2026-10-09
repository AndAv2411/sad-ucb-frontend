<script setup lang="ts">
import { computed } from 'vue'
import { RouterLink } from 'vue-router'
import type { EntradaActividad } from '@/api/actividad'
import { describirActividad } from '@/lib/actividad'
import { formatearFechaHora, formatearHora, haceCuanto } from '@/lib/fecha'

/**
 * Una entrada de la bitácora del proyecto (V59): quién, qué (en una frase), lo citado y la sub-fase como enlace. La
 * usan la tarjeta «Actividad reciente» (con «hace cuánto») y la pantalla completa (con la hora: el día va arriba).
 */
const props = withDefaults(
  defineProps<{
    entrada: EntradaActividad
    proyectoId: number
    completo?: boolean
    /** Para «hace cuánto»; se pasa para que toda la lista use el mismo instante. */
    ahora?: Date
  }>(),
  { completo: false, ahora: () => new Date() },
)

const d = computed(() => describirActividad(props.entrada))
const cuando = computed(() =>
  props.completo ? formatearHora(props.entrada.creadoEn) : haceCuanto(props.entrada.creadoEn, props.ahora),
)
</script>

<template>
  <li class="linea-actividad" data-testid="linea-actividad" :data-tipo="entrada.tipo">
    <span class="actividad-icono" :class="`tono-${d.tono}`" aria-hidden="true"><i :class="d.icono" /></span>
    <div class="min-w-0 flex-1">
      <p class="text-sm leading-snug">
        <strong class="font-semibold">{{ entrada.usuarioNombre ?? 'Alguien' }}</strong> {{ d.frase }}
      </p>
      <p v-if="d.cita" class="actividad-cita" data-testid="cita-actividad">{{ d.cita }}</p>
      <p v-if="d.nota" class="text-xs texto-secundario mt-1">{{ d.nota }}</p>
      <p class="actividad-meta">
        <RouterLink
          v-if="entrada.faseId && entrada.faseCodigo"
          :to="{ name: 'fase', params: { id: proyectoId, faseId: entrada.faseId } }"
          class="actividad-fase"
          :aria-label="`Ir a la sub-fase ${entrada.faseCodigo} ${entrada.faseNombre ?? ''}`"
        >
          {{ entrada.faseCodigo }}<span v-if="completo" class="font-normal"> · {{ entrada.faseNombre }}</span>
        </RouterLink>
        <time :datetime="entrada.creadoEn" :title="formatearFechaHora(entrada.creadoEn)">{{ cuando }}</time>
        <span v-if="entrada.reconstruida" class="inline-flex items-center gap-1" data-testid="reconstruida">
          <i class="pi pi-history text-[0.7rem]" aria-hidden="true" />reconstruida
        </span>
      </p>
    </div>
  </li>
</template>
