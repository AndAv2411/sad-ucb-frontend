<script setup lang="ts">
import { computed, ref } from 'vue'
import { escaleraDeUmbrales } from '@/lib/materialidad'
import { LOCALE_NUMEROS } from '@/lib/formato'

/**
 * La escalera de umbrales de la 4.1 (2026-10-05, pedido del autor: «algún dashboard interesante, dado que hay tantos
 * datos numéricos»): la materialidad global, la de desempeño y la específica de cada cuenta en una misma regla, de la
 * más amplia a la más estricta, cada una con qué parte de la global es. Responde «¿con qué vara se mide cada cosa?»:
 * que una cuenta específica se audita con un umbral mucho más chico que el global.
 *
 * Un escalón por umbral, con su nombre escrito: el color no identifica nada, así que va en **una sola gama**, más
 * oscura cuanto más amplio el umbral (la guía de visualización, para magnitudes ordenadas). Es diseño de la
 * auditoría: umbrales, no resultados de pruebas. Usa los mismos valores en vivo que las tarjetas de arriba.
 */
const props = defineProps<{
  global: number | null
  desempeno: number | null
  especificas: { cuenta: string; monto: number | null }[]
  formato: (valor: number) => string
}>()

const escalones = computed(() => escaleraDeUmbrales(props.global, props.desempeno, props.especificas))

/*
 * Con muchas cuentas (2026-10-05, pedido del autor: «¿qué pasa cuando hay más?»), la escalera va arriba del formulario
 * y lo empujaba hacia abajo: con doce medía 800 px. Se ven las cinco específicas de umbral más alto y el resto se
 * despliega. El tipo («Específica») va una vez, encabezando el grupo, y no en cada fila.
 */
const VISIBLES = 5
const verTodas = ref(false)
const ocultas = computed(() => Math.max(0, escalones.value.filter((e) => e.tipo === 'especifica').length - VISIBLES))
const mostrados = computed(() => {
  let especificas = 0
  return escalones.value
    .filter((e) => e.tipo !== 'especifica' || verTodas.value || especificas++ < VISIBLES)
    .map((e, i, lista) => ({ ...e, conTipo: i === 0 || lista[i - 1]!.tipo !== e.tipo }))
})

/** «74,49 %», con coma y hasta dos decimales: lo mismo que dice la tarjeta del desempeño de arriba. */
const porcentaje = (p: number) =>
  `${new Intl.NumberFormat(LOCALE_NUMEROS, { maximumFractionDigits: 2 }).format(Math.round(p * 10000) / 100)} %`
</script>

<template>
  <section v-if="escalones.length > 1" class="escalera-umbrales" aria-labelledby="titulo-escalera" data-testid="escalera-umbrales">
    <h3 id="titulo-escalera" class="text-sm font-bold">Escalera de umbrales</h3>
    <p class="mb-3 text-xs texto-secundario">
      Con qué vara se mide cada cosa, de la más amplia a la más estricta. Cada barra, comparada con la global.
    </p>
    <ol class="flex flex-col gap-2.5">
      <li v-for="e in mostrados" :key="e.clave" class="escalon" :class="`escalon-${e.tipo}`">
        <span class="escalon-etiqueta">
          <span v-if="e.conTipo" class="escalon-tipo">{{ e.tipoEtiqueta }}</span>
          {{ e.etiqueta }}
        </span>
        <span class="escalon-pista" aria-hidden="true">
          <span class="escalon-barra" :style="{ width: `${Math.max(1, e.proporcion * 100)}%` }" />
        </span>
        <span class="escalon-cifra">
          <strong>{{ formato(e.monto) }}</strong>
          <span class="texto-secundario">
            {{ e.tipo === 'global' ? 'la referencia' : `${porcentaje(e.proporcion)} de la global` }}
          </span>
        </span>
      </li>
    </ol>
    <div v-if="ocultas" class="mt-2 flex justify-end">
      <button
        type="button"
        class="grafico-alternar"
        :aria-expanded="verTodas"
        data-testid="escalera-ver-todas"
        @click="verTodas = !verTodas"
      >
        <i :class="verTodas ? 'pi pi-chevron-up' : 'pi pi-chevron-down'" aria-hidden="true" />
        {{ verTodas ? 'Ver menos' : `Ver ${ocultas === 1 ? 'la cuenta restante' : `las ${ocultas} cuentas restantes`}` }}
      </button>
    </div>
  </section>
</template>
