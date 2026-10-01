<script setup lang="ts">
import { computed, ref } from 'vue'
import Card from 'primevue/card'
import Select from 'primevue/select'
import EsqueletoTabla from '@/components/esqueleto/EsqueletoTabla.vue'
import { useMapaCalor } from '@/composables/useRiesgos'
import { useCiclos } from '@/composables/useCiclos'
import {
  CLASES_BANDA,
  CLASES_BANDA_VACIA,
  ETIQUETA_BANDA,
  NIVELES,
  RANGO_BANDA,
  construirGrilla,
  type BandaRiesgo,
} from '@/lib/riesgo'
import ErrorDeCarga from '@/components/ErrorDeCarga.vue'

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
 *
 * **El tamaño** (2026-09-28). Hasta esta fecha la grilla medía siempre 80 × 56 px
 * por celda, pegada a la izquierda de la tarjeta: a cualquier ancho quedaban dos
 * tercios de la tarjeta vacíos y los números en letra de 10 px. Ahora las celdas
 * crecen con el espacio, con un tope para que sigan cerca de cuadradas —un mapa
 * de celdas chatas y anchas se lee peor—, y en pantallas anchas la leyenda pasa
 * al costado en vez de quedar abajo. En pantallas angostas todo sigue apilado.
 *
 * **Los ejes tienen título visible.** Antes solo se veían los números del 1 al
 * 5, y cuál eje era el impacto lo decía únicamente el `caption` para lectores de
 * pantalla.
 */
const props = defineProps<{ faseId: number; proyectoId?: number }>()

/**
 * Un mapa por ciclo (pedido de auditoría, 2026-09-30): el mismo mapa, contando solo los riesgos del ciclo
 * elegido. Sin elegir, todos los riesgos, como antes. El filtro lo hace el backend (`?cicloId=`).
 */
const ciclos = useCiclos(() => props.proyectoId ?? 0)
const opcionesCiclo = computed(() =>
  (ciclos.data.value ?? []).map((c) => ({ valor: c.id, etiqueta: c.nombre })),
)
const cicloId = ref<number | null>(null)
const nombreCiclo = computed(
  () => opcionesCiclo.value.find((c) => c.valor === cicloId.value)?.etiqueta ?? null,
)

const query = useMapaCalor(() => props.faseId, cicloId)
const grilla = computed(() => construirGrilla(query.data.value))
const total = computed(() =>
  grilla.value.flat().reduce((suma, celda) => suma + celda.cantidadRiesgos, 0),
)

const BANDAS: BandaRiesgo[] = ['BAJO', 'MODERADO', 'ALTO']
</script>

<template>
  <Card>
    <template #title>Mapa de calor del riesgo inherente</template>
    <template #content>
      <div v-if="opcionesCiclo.length" class="mt-2 flex flex-wrap items-center gap-2">
        <label for="mapaCiclo" class="text-sm font-medium text-surface-900 dark:text-surface-100">Ciclo</label>
        <Select
          input-id="mapaCiclo"
          v-model="cicloId"
          :options="opcionesCiclo"
          option-label="etiqueta"
          option-value="valor"
          placeholder="Todos los ciclos"
          show-clear
          class="w-full sm:w-72"
          data-testid="mapa-ciclo"
        />
        <span v-if="nombreCiclo" class="text-xs text-surface-600 dark:text-surface-400">
          Solo los riesgos de «{{ nombreCiclo }}».
        </span>
      </div>

      <EsqueletoTabla v-if="query.isPending.value" :filas="5" :con-cabecera="false" />

      <ErrorDeCarga v-else-if="query.isError.value" :consulta="query" mensaje="No se pudo cargar el mapa de calor." />

      <div v-else class="flex flex-col gap-4 mt-2">
        <p class="text-sm text-surface-600 dark:text-surface-400">
          Impacto × probabilidad. Cada celda muestra la puntuación y, si los hay, cuántos riesgos
          caen en ella. Esa banda es el <strong>riesgo inherente</strong>, que después se combina con
          el riesgo de control de cada riesgo para obtener el de incorrección material.
        </p>

        <div class="flex flex-col gap-6 lg:flex-row lg:items-start">
        <!--
          `min-w` para que en una pantalla muy angosta la grilla se desplace en vez
          de aplastarse. 18rem y no 20: en un teléfono de 390 px el espacio útil
          de la tarjeta es de ~318 px, y con 20rem (320) aparecía una barra de
          desplazamiento por 2 px. A 18rem las celdas miden ~40 px, y "25" entra.
        -->
        <div class="overflow-x-auto lg:flex-1 lg:max-w-3xl">
          <table
            class="w-full min-w-[18rem] table-fixed border-separate border-spacing-1.5 text-sm"
            data-testid="mapa"
          >
            <caption class="sr-only">
              Matriz de riesgos: impacto en las filas, probabilidad en las columnas
            </caption>
            <thead>
              <tr>
                <th class="w-16"></th>
                <th
                  :colspan="NIVELES.length"
                  scope="colgroup"
                  class="text-xs font-semibold text-surface-700 dark:text-surface-300"
                  data-testid="eje-probabilidad"
                >
                  Probabilidad →
                </th>
              </tr>
              <tr>
                <th
                  class="w-16 pr-2 text-right align-bottom text-xs font-semibold text-surface-700 dark:text-surface-300"
                  data-testid="eje-impacto"
                >
                  Impacto ↑
                </th>
                <th
                  v-for="p in NIVELES"
                  :key="p"
                  scope="col"
                  class="pb-1 text-xs font-medium text-surface-600 dark:text-surface-400"
                >
                  {{ p }}
                </th>
              </tr>
            </thead>
            <tbody>
              <tr v-for="fila in grilla" :key="fila[0]!.impacto">
                <th
                  scope="row"
                  class="pr-2 text-right text-xs font-medium text-surface-600 dark:text-surface-400 whitespace-nowrap"
                >
                  {{ fila[0]!.impacto }}
                </th>
                <!--
                  Las celdas **vacías se ven apagadas**, para que el mapa no se
                  lea como un degradado donde no se distingue dónde caen los
                  riesgos — lo único que un mapa de calor tiene que contestar de
                  un vistazo. El color de banda se conserva en las 25 posiciones
                  para que la escala se siga entendiendo.

                  La diferencia se hace con el **fondo** (`CLASES_BANDA_VACIA`)
                  y un anillo en las que sí tienen riesgos, nunca atenuando la
                  celda entera: eso apagaba también los números, que son
                  justamente la alternativa al color.
                -->
                <!--
                  La transición de color no es adorno: cuando se agrega un
                  riesgo, la celda que cambia de banda es la única que se mueve,
                  y así se ve **cuál** fue. El mapa y la tabla de arriba son dos
                  consultas distintas y no se refrescan en el mismo frame, así
                  que sin esto el cambio pasa desapercibido.
                -->
                <td
                  v-for="celda in fila"
                  :key="celda.probabilidad"
                  class="rounded-md text-center align-middle h-16 sm:h-20 transition-colors duration-200"
                  :class="[
                    celda.cantidadRiesgos
                      ? [CLASES_BANDA[celda.banda], 'ring-1 ring-inset ring-black/15 dark:ring-white/25']
                      : CLASES_BANDA_VACIA[celda.banda],
                  ]"
                >
                  <!--
                    El número de riesgos y la puntuación van SIEMPRE, no solo el
                    color: quien no distinga rojo de verde tiene que poder leer
                    el mapa igual.
                  -->
                  <span class="block font-semibold text-lg sm:text-xl leading-tight">{{
                    celda.cantidadRiesgos
                  }}</span>
                  <span class="block text-xs opacity-80">{{ celda.puntuacion }}</span>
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

        <!-- La leyenda: debajo en pantallas angostas, al costado desde lg. -->
        <div class="flex flex-col gap-3 text-xs lg:w-72 lg:shrink-0 lg:pt-8" data-testid="leyenda">
          <span class="text-surface-600 dark:text-surface-400">Puntuación = impacto × probabilidad:</span>
          <div class="flex flex-wrap items-center gap-x-5 gap-y-2 lg:flex-col lg:items-start">
            <span v-for="banda in BANDAS" :key="banda" class="flex items-center gap-1.5">
              <span class="inline-block w-3 h-3 rounded-sm" :class="CLASES_BANDA[banda]" />
              <span class="font-medium">{{ ETIQUETA_BANDA[banda] }}</span>
              <span class="text-surface-600 dark:text-surface-400 tabular-nums">{{ RANGO_BANDA[banda] }}</span>
            </span>
          </div>

          <p class="text-surface-600 dark:text-surface-400">
            Los cortes entre bandas los define esta aplicación: no hay una norma que los fije. Se
            eligió el criterio prudente — un riesgo de impacto máximo con probabilidad media (5 × 3 =
            15) ya cuenta como alto.
          </p>

          <p v-if="!total" class="text-sm text-surface-600 dark:text-surface-400">
            Todavía no se registró ningún riesgo, así que el mapa está vacío.
          </p>
        </div>
        </div>
      </div>
    </template>
  </Card>
</template>
