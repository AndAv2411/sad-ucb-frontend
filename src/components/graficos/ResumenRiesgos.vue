<script setup lang="ts">
import { computed, ref } from 'vue'
import SelectButton from 'primevue/selectbutton'
import BarrasApiladas from '@/components/graficos/BarrasApiladas.vue'
import type { Riesgo } from '@/api/riesgos'
import {
  porProcedencia,
  riesgosPorCiclo,
  riesgosPorManejo,
  SERIE_UNICA,
  SERIES_NIVEL,
  SERIES_PROCEDENCIA,
  type NivelParaGrafico,
} from '@/lib/indicadores'

/**
 * Los riesgos de la 4.3 en números (B3, 2026-10-05; el plan pedía «barras por nivel de riesgo y ciclo»): por ciclo y
 * nivel —el inherente, que sale de la puntuación, o el de incorrección material, que suma el riesgo de control—, por
 * manejo, y cuántos escribió el equipo frente a cuántos entraron aceptando una sugerencia de la IA. Va en la propia
 * 4.3, debajo del mapa de calor, y en el panel del proyecto.
 */
const props = defineProps<{ riesgos: Riesgo[] }>()

const nivel = ref<NivelParaGrafico>('inherente')
const OPCIONES_NIVEL = [
  { valor: 'inherente', etiqueta: 'Inherente' },
  { valor: 'incorreccion', etiqueta: 'De incorrección material' },
]

const porCiclo = computed(() => riesgosPorCiclo(props.riesgos, nivel.value))
const porManejo = computed(() => riesgosPorManejo(props.riesgos))
const procedencia = computed(() => porProcedencia(props.riesgos, 'Riesgos'))
const deLaIa = computed(() => props.riesgos.filter((r) => r.sugeridoPorIa).length)
</script>

<template>
  <div class="flex flex-col gap-6" data-testid="resumen-riesgos">
    <p v-if="!riesgos.length" class="text-sm texto-secundario">
      Todavía no hay riesgos registrados en la 4.3.
    </p>

    <template v-else>
      <section aria-labelledby="titulo-riesgos-ciclo">
        <div class="mb-3 flex flex-wrap items-center justify-between gap-2">
          <h3 id="titulo-riesgos-ciclo" class="text-sm font-bold">Por ciclo y nivel</h3>
          <SelectButton
            v-model="nivel"
            :options="OPCIONES_NIVEL"
            option-label="etiqueta"
            option-value="valor"
            :allow-empty="false"
            size="small"
            aria-label="Nivel de riesgo que se muestra"
          />
        </div>
        <BarrasApiladas
          titulo="Riesgos por ciclo y nivel"
          :series="SERIES_NIVEL"
          :filas="porCiclo"
          :unidad="['riesgo', 'riesgos']"
        />
      </section>

      <div class="grid gap-6 lg:grid-cols-2">
        <section aria-labelledby="titulo-riesgos-manejo">
          <h3 id="titulo-riesgos-manejo" class="mb-3 text-sm font-bold">Por manejo del riesgo</h3>
          <BarrasApiladas
            titulo="Riesgos por manejo"
            :series="[SERIE_UNICA]"
            :filas="porManejo"
            :unidad="['riesgo', 'riesgos']"
          />
        </section>
        <section aria-labelledby="titulo-riesgos-ia">
          <h3 id="titulo-riesgos-ia" class="mb-1 text-sm font-bold">Del equipo y de la IA</h3>
          <p class="mb-3 text-xs texto-secundario">
            {{ deLaIa }} de {{ riesgos.length }} entraron aceptando una sugerencia de la IA, con su justificación.
          </p>
          <BarrasApiladas
            titulo="Riesgos del equipo y sugeridos por la IA"
            :series="SERIES_PROCEDENCIA"
            :filas="procedencia"
            :unidad="['riesgo', 'riesgos']"
            leyenda-completa
          />
        </section>
      </div>
    </template>
  </div>
</template>
