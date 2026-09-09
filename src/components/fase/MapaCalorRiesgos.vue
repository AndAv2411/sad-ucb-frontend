<script setup lang="ts">
import { computed } from 'vue'
import Card from 'primevue/card'
import Message from 'primevue/message'
import { useMapaCalor } from '@/composables/useRiesgos'
import {
  CLASES_BANDA,
  ETIQUETA_BANDA,
  NIVELES,
  RANGO_BANDA,
  construirGrilla,
  type BandaRiesgo,
} from '@/lib/riesgo'

/**
 * Mapa de calor de la matriz de riesgos (sub-fase 4.3).
 *
 * El backend devuelve el dato crudo —las 25 celdas, con `cantidadRiesgos` en
 * cero donde no hay nada— y **no clasifica en bandas**. `construirGrilla` las
 * ordena, calcula la banda de cada una y rellena las que faltaran.
 *
 * **La leyenda muestra los rangos numéricos, no solo los nombres de las
 * bandas.** Los cortes son una decisión de este frontend (no hay norma que los
 * fije), así que la pantalla tiene que poder explicarse sola: quien la mire
 * debe ver de dónde sale cada color sin buscarlo en el código. Los números
 * salen de `RANGO_BANDA`, que los **calcula** a partir de los límites — no
 * pueden quedar desfasados de la lógica real.
 */
const props = defineProps<{ faseId: number }>()

const query = useMapaCalor(() => props.faseId)
const grilla = computed(() => construirGrilla(query.data.value))
const total = computed(() =>
  grilla.value.flat().reduce((suma, celda) => suma + celda.cantidadRiesgos, 0),
)

const BANDAS: BandaRiesgo[] = ['BAJO', 'MODERADO', 'ALTO']
</script>

<template>
  <Card>
    <template #title>Mapa de calor</template>
    <template #content>
      <p v-if="query.isPending.value" class="text-sm text-surface-500">Cargando…</p>

      <Message v-else-if="query.isError.value" severity="error" :closable="false">
        No se pudo cargar el mapa de calor.
      </Message>

      <div v-else class="flex flex-col gap-4 mt-2">
        <p class="text-sm text-surface-500">
          Impacto × probabilidad. Cada celda muestra la puntuación y, si los hay, cuántos riesgos
          caen en ella.
        </p>

        <div class="overflow-x-auto">
          <table class="border-separate border-spacing-1 text-sm">
            <caption class="sr-only">
              Matriz de riesgos: impacto en las filas, probabilidad en las columnas
            </caption>
            <thead>
              <tr>
                <th class="w-20"></th>
                <th
                  v-for="p in NIVELES"
                  :key="p"
                  scope="col"
                  class="w-20 pb-1 text-xs font-medium text-surface-500"
                >
                  {{ p }}
                </th>
              </tr>
            </thead>
            <tbody>
              <tr v-for="fila in grilla" :key="fila[0]!.impacto">
                <th
                  scope="row"
                  class="pr-2 text-right text-xs font-medium text-surface-500 whitespace-nowrap"
                >
                  {{ fila[0]!.impacto }}
                </th>
                <!--
                  Las celdas **vacías se atenúan enteras**, no solo su número.
                  Antes todas iban a plena saturación y el mapa se leía como un
                  degradado de colores donde no se distinguía dónde estaban los
                  riesgos — que es lo único que un mapa de calor tiene que
                  contestar de un vistazo. El color de banda igual se ve, para
                  que la escala siga entendiéndose en las 25 posiciones.
                -->
                <td
                  v-for="celda in fila"
                  :key="celda.probabilidad"
                  class="rounded text-center align-middle h-14 w-20 transition-opacity"
                  :class="[
                    CLASES_BANDA[celda.banda],
                    celda.cantidadRiesgos
                      ? 'ring-1 ring-inset ring-black/15 dark:ring-white/25'
                      : 'opacity-35',
                  ]"
                >
                  <!--
                    El número de riesgos y la puntuación van SIEMPRE, no solo el
                    color: quien no distinga rojo de verde tiene que poder leer
                    el mapa igual.
                  -->
                  <span class="block font-semibold text-base">{{ celda.cantidadRiesgos }}</span>
                  <span class="block text-[0.7rem] opacity-70">{{ celda.puntuacion }}</span>
                  <span class="sr-only">
                    {{ ETIQUETA_BANDA[celda.banda] }} — impacto {{ celda.impacto }}, probabilidad
                    {{ celda.probabilidad }}.
                    {{
                      celda.cantidadRiesgos
                        ? `${celda.cantidadRiesgos} riesgo${celda.cantidadRiesgos === 1 ? '' : 's'}`
                        : 'Sin riesgos'
                    }}
                  </span>
                </td>
              </tr>
            </tbody>
          </table>
        </div>

        <div class="flex flex-wrap items-center gap-x-5 gap-y-2 text-xs">
          <span class="text-surface-500">Puntuación = impacto × probabilidad:</span>
          <span v-for="banda in BANDAS" :key="banda" class="flex items-center gap-1.5">
            <span class="inline-block w-3 h-3 rounded-sm" :class="CLASES_BANDA[banda]" />
            <span class="font-medium">{{ ETIQUETA_BANDA[banda] }}</span>
            <span class="text-surface-500 tabular-nums">{{ RANGO_BANDA[banda] }}</span>
          </span>
        </div>

        <p class="text-xs text-surface-400">
          Los cortes entre bandas los define esta aplicación: no hay una norma que los fije. Se
          eligió el criterio prudente — un riesgo de impacto máximo con probabilidad media (5 × 3 =
          15) ya cuenta como alto.
        </p>

        <p v-if="!total" class="text-sm text-surface-500">
          Todavía no se registró ningún riesgo, así que el mapa está vacío.
        </p>
      </div>
    </template>
  </Card>
</template>
