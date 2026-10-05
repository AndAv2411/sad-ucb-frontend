<script setup lang="ts">
import { computed } from 'vue'
import { posicionEnCriterio } from '@/lib/materialidad'

/**
 * El criterio mínimo–máximo de la materialidad global como una barra, con una marca donde cae el valor elegido
 * (2026-10-02, pedido del autor: «la pantalla de cálculo de materialidad más linda a la vista»). Dentro del criterio,
 * la marca es de la marca; fuera, naranja y pegada al borde que se pasó, como el aviso de abajo. Solo muestra: no
 * cambia ningún cálculo ni bloquea nada.
 */
const props = defineProps<{
  minimo: number | null
  maximo: number | null
  valor: number | null
  /** Cómo se escriben los montos (el `monto` del formulario). */
  formato: (v: number | null) => string
  /** Qué es el valor: «redondeo» o «calculado». */
  etiqueta: string
}>()

const ubicacion = computed(() => posicionEnCriterio(props.valor, props.minimo, props.maximo))
</script>

<template>
  <div v-if="minimo != null && maximo != null" class="barra-criterio" data-testid="barra-criterio">
    <div class="flex items-baseline justify-between gap-2 text-xs texto-secundario">
      <span>Criterio mínimo <strong class="tabular-nums text-surface-800 dark:text-surface-100">{{ formato(minimo) }}</strong></span>
      <span>máximo <strong class="tabular-nums text-surface-800 dark:text-surface-100">{{ formato(maximo) }}</strong></span>
    </div>
    <div class="barra-criterio-pista" aria-hidden="true">
      <span
        v-if="ubicacion"
        class="barra-criterio-marca"
        :class="{ 'fuera-del-criterio': !ubicacion.dentro }"
        :style="{ left: `${ubicacion.posicion * 100}%` }"
      />
    </div>
    <p v-if="ubicacion" class="text-xs" :class="ubicacion.dentro ? 'texto-secundario' : 'text-orange-800 dark:text-orange-300'">
      El {{ etiqueta }}, {{ formato(valor) }},
      {{ ubicacion.dentro ? 'cae dentro del criterio.' : 'queda fuera del criterio.' }}
    </p>
  </div>
</template>
