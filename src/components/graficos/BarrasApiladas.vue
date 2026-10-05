<script setup lang="ts">
import { computed, ref } from 'vue'
import { totalDeFila, type FilaGrafico, type SerieGrafico } from '@/lib/indicadores'

/**
 * Barras horizontales apiladas, hechas a mano (B3, 2026-10-05; decisión del autor: gráficos propios y no una
 * librería). Todo lo que se lee es **texto del DOM** —etiquetas, totales, leyenda, el aviso al pasar el puntero, la
 * tabla—, así que pasa por las auditorías de contraste y de tamaño mínimo, que no ven lo que se dibuja en un
 * `<canvas>`. Los colores salen de clases (`serie-*`, `tramo-*`), y con ellas el tema oscuro.
 *
 * Según la guía de visualización: barras finas (18 px) con la punta redondeada y la base recta, 2 px de aire entre
 * tramos, la leyenda siempre que hay más de una serie, los textos en colores de texto y nunca en el de la serie, y
 * una **tabla** con los mismos números para quien no distingue los colores o usa un lector de pantalla. El aviso al
 * pasar el puntero es un extra: nada de lo que dice falta en la tabla.
 *
 * Todas las barras comparten la escala (la fila más larga llega al borde), salvo con `porcentaje`, donde cada fila
 * se lee como el 100 % de lo suyo.
 */
const props = withDefaults(
  defineProps<{
    /** Qué muestra el gráfico, para el lector de pantalla y el encabezado de la tabla. */
    titulo: string
    series: SerieGrafico[]
    filas: FilaGrafico[]
    /** Cómo se llama lo que se cuenta, en singular y plural: `['riesgo', 'riesgos']`. */
    unidad?: [string, string]
    /** Cada fila al 100 %: se compara la composición, no el tamaño. */
    porcentaje?: boolean
    /** Lo que se muestra si no hay nada que dibujar. */
    vacio?: string
    /** La leyenda con todas las series, también las que están en cero («0 sugeridos por la IA» también dice algo). */
    leyendaCompleta?: boolean
    /** Cómo se escribe un valor (montos con su formato); por defecto, el número tal cual. */
    formato?: (valor: number) => string
  }>(),
  {
    unidad: () => ['elemento', 'elementos'],
    porcentaje: false,
    vacio: 'Todavía no hay datos.',
    leyendaCompleta: false,
    formato: (valor: number) => String(valor),
  },
)

const verTabla = ref(false)

const maximo = computed(() => Math.max(1, ...props.filas.map(totalDeFila)))
/** El ancho de la columna del total, el del más largo: todas las filas terminan sus barras en el mismo lugar. */
const anchoTotal = computed(() => `calc(${Math.max(2, ...props.filas.map((f) => props.formato(totalDeFila(f)).length))}ch + 0.75rem)`)
const conDatos = computed(() => props.filas.some((f) => totalDeFila(f) > 0))
/** Solo las series que aparecen en alguna fila: una leyenda con ceros no dice nada. */
const seriesPresentes = computed(() =>
  props.series.filter((s) => props.filas.some((f) => (f.valores[s.clave] ?? 0) > 0)),
)
const seriesEnLeyenda = computed(() => (props.leyendaCompleta ? props.series : seriesPresentes.value))
const totalesPorSerie = computed(() =>
  Object.fromEntries(
    props.series.map((s) => [s.clave, props.filas.reduce((a, f) => a + (f.valores[s.clave] ?? 0), 0)]),
  ),
)

function tramos(fila: FilaGrafico) {
  const total = totalDeFila(fila)
  const base = props.porcentaje ? Math.max(1, total) : maximo.value
  return props.series
    .map((s) => ({ serie: s, valor: fila.valores[s.clave] ?? 0 }))
    .filter((t) => t.valor > 0)
    .map((t) => ({ ...t, ancho: (t.valor / base) * 100, porcentaje: total ? Math.round((t.valor / total) * 100) : 0 }))
}

/** La fila dicha en palabras, para el lector de pantalla: «Ventas, 3 riesgos: 2 Alto, 1 Moderado». */
function enPalabras(fila: FilaGrafico) {
  const total = totalDeFila(fila)
  const cantidad = `${props.formato(total)} ${total === 1 ? props.unidad[0] : props.unidad[1]}`
  const partes = tramos(fila).map((t) => `${props.formato(t.valor)} ${t.serie.etiqueta}`)
  return props.series.length > 1 && partes.length ? `${fila.etiqueta}, ${cantidad}: ${partes.join(', ')}` : `${fila.etiqueta}, ${cantidad}`
}
</script>

<template>
  <div class="grafico-barras">
    <p v-if="!conDatos" class="text-sm texto-secundario">{{ vacio }}</p>

    <template v-else>
      <ul v-if="seriesEnLeyenda.length > 1" class="grafico-leyenda" aria-label="Leyenda">
        <li v-for="s in seriesEnLeyenda" :key="s.clave" class="grafico-clave" :class="s.clase">
          <span class="grafico-muestra" aria-hidden="true" />
          {{ s.etiqueta }}
          <span class="grafico-clave-total">{{ formato(totalesPorSerie[s.clave] ?? 0) }}</span>
        </li>
      </ul>

      <table v-if="verTabla" class="grafico-tabla">
        <caption class="sr-only">{{ titulo }}</caption>
        <thead>
          <tr>
            <th scope="col" />
            <th v-for="s in seriesPresentes" :key="s.clave" scope="col">{{ s.etiqueta }}</th>
            <th v-if="seriesPresentes.length > 1" scope="col">Total</th>
          </tr>
        </thead>
        <tbody>
          <tr v-for="f in filas" :key="f.clave">
            <th scope="row">{{ f.etiqueta }}</th>
            <td v-for="s in seriesPresentes" :key="s.clave">{{ formato(f.valores[s.clave] ?? 0) }}</td>
            <td v-if="seriesPresentes.length > 1" class="font-semibold">{{ formato(totalDeFila(f)) }}</td>
          </tr>
        </tbody>
      </table>

      <ul v-else class="grafico-filas" :aria-label="titulo" :style="{ '--ancho-total': anchoTotal }">
        <li v-for="f in filas" :key="f.clave" class="grafico-fila">
          <span class="grafico-etiqueta" aria-hidden="true">
            {{ f.etiqueta }}
            <span v-if="f.detalle" class="grafico-detalle">{{ f.detalle }}</span>
          </span>
          <span class="sr-only">{{ enPalabras(f) }}{{ f.detalle ? `, ${f.detalle}` : '' }}</span>
          <span class="grafico-pista" aria-hidden="true">
            <span
              v-for="t in tramos(f)"
              :key="t.serie.clave"
              class="grafico-tramo"
              :class="t.serie.clase"
              :style="{ width: `${t.ancho}%` }"
            >
              <span class="grafico-aviso">
                <strong>{{ formato(t.valor) }}</strong> {{ t.serie.etiqueta }}
                <span v-if="tramos(f).length > 1" class="texto-secundario"> · {{ t.porcentaje }} %</span>
              </span>
            </span>
          </span>
          <span class="grafico-total" aria-hidden="true">{{ formato(totalDeFila(f)) }}</span>
        </li>
      </ul>

      <!-- Debajo, chico: la tabla es la otra forma de leer lo mismo, no la principal. -->
      <div class="grafico-pie">
        <button
          type="button"
          class="grafico-alternar"
          :aria-pressed="verTabla"
          @click="verTabla = !verTabla"
        >
          <i :class="verTabla ? 'pi pi-chart-bar' : 'pi pi-table'" aria-hidden="true" />
          {{ verTabla ? 'Ver gráfico' : 'Ver tabla' }}
        </button>
      </div>
    </template>
  </div>
</template>
