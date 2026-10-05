<script setup lang="ts">
import { computed } from 'vue'
import { ubicarEnCronograma, type PeriodoCronograma } from '@/lib/cronograma'
import { duracionEntre, formatearFecha } from '@/lib/fecha'

/**
 * El cronograma de la sub-fase 2.2 (2026-10-04): las fechas que se eligieron arriba, dibujadas en una sola línea de
 * tiempo —el encargo y el trabajo de campo como barras, la reunión de cierre como una marca— con una regla de meses
 * debajo. Se redibuja mientras se eligen las fechas.
 *
 * Es solo una vista: no valida que las fechas encajen (ver `lib/cronograma`). Lo que dice está también en los campos
 * y en la columna de la derecha, así que el dibujo es decorativo para un lector de pantalla.
 */
const props = defineProps<{ periodos: PeriodoCronograma[] }>()

const cronograma = computed(() => ubicarEnCronograma(props.periodos))

const filas = computed(() =>
  props.periodos.map((p) => {
    const tramo = cronograma.value?.tramos.find((t) => t.clave === p.clave) ?? null
    let detalle = 'Por definir'
    if (tramo) detalle = tramo.hito ? formatearFecha(tramo.inicio) : (duracionEntre(tramo.inicio, tramo.fin) ?? '')
    return { clave: p.clave, etiqueta: p.etiqueta, tramo, detalle }
  }),
)

/** Las etiquetas de mes muy pegadas a un borde se saltan: se saldrían del recuadro. */
const etiquetasDeMes = computed(() =>
  (cronograma.value?.marcas ?? []).filter((m) => m.posicion > 4 && m.posicion < 96),
)
</script>

<template>
  <div class="cronograma" data-testid="cronograma">
    <p v-if="cronograma" class="mb-3 text-sm text-surface-800 dark:text-surface-100">
      Del <strong>{{ formatearFecha(cronograma.desde) }}</strong> al
      <strong>{{ formatearFecha(cronograma.hasta) }}</strong>
    </p>
    <p v-else class="mb-3 text-sm texto-secundario">
      Elige las fechas de arriba y acá se dibuja cómo encajan.
    </p>

    <div class="flex flex-col gap-2.5">
      <div v-for="f in filas" :key="f.clave" class="cronograma-fila">
        <span class="cronograma-etiqueta">{{ f.etiqueta }}</span>
        <div class="cronograma-pista" :class="{ 'pista-vacia': !f.tramo }" aria-hidden="true">
          <!-- Las líneas de mes, solo en las filas que tienen algo que medir. -->
          <span
            v-for="m in f.tramo ? (cronograma?.marcas ?? []) : []"
            :key="m.posicion"
            class="pista-mes"
            :style="{ left: `${m.posicion}%` }"
          />
          <span
            v-if="f.tramo && !f.tramo.hito"
            class="cronograma-barra"
            :class="`barra-${f.clave}`"
            :style="{ left: `${f.tramo.izquierda}%`, width: `${f.tramo.ancho}%` }"
          />
          <span
            v-else-if="f.tramo"
            class="cronograma-hito"
            :style="{ left: `${f.tramo.izquierda}%` }"
          />
        </div>
        <span class="cronograma-detalle" :class="{ 'texto-secundario': !f.tramo }">{{ f.detalle }}</span>
      </div>

      <div v-if="etiquetasDeMes.length" class="cronograma-fila cronograma-escala" aria-hidden="true">
        <span class="cronograma-etiqueta" />
        <div class="escala-pista">
          <span
            v-for="m in etiquetasDeMes"
            :key="m.posicion"
            class="escala-mes"
            :style="{ left: `${m.posicion}%` }"
            >{{ m.etiqueta }}</span
          >
        </div>
        <span class="cronograma-detalle" />
      </div>
    </div>
  </div>
</template>
