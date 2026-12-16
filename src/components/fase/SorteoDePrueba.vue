<script setup lang="ts">
import { computed, nextTick, ref } from 'vue'
import Button from 'primevue/button'
import Column from 'primevue/column'
import DataTable from 'primevue/datatable'
import Message from 'primevue/message'
import Tag from 'primevue/tag'
import CampoNumero from '@/components/CampoNumero.vue'
import { useEjecutarPrueba, usePruebaMuestreo } from '@/composables/useMuestreo'
import { mostrarError } from '@/lib/errores'
import { formatearFechaHora } from '@/lib/fecha'
import { columnasDeLaPoblacion, formatearCelda } from '@/lib/muestreo'
import type { ElementoMuestra } from '@/api/muestreo'

/**
 * El sorteo de prueba de un muestreo (B6 del Dr. Mendoza, 2026-10-05; backend V47). Hay una semilla **principal** por
 * muestreo —la del intento válido, la que da la muestra que va al papel de trabajo— y una **de prueba**, que se guarda y
 * la siguiente reemplaza (decisión del autor). Probar usa los mismos parámetros que la muestra (tamaño, rango,
 * duplicados, partidas específicas) y **no la toca**: ni la muestra, ni su semilla, ni la versión del muestreo.
 *
 * Sirve para dos cosas: probar otra semilla, y comprobar con la principal que el sorteo se reproduce —lo que promete
 * el método de IDEA—. Por eso se compara con la muestra: «coincide entera», o «coincide en N de M». Va en un recuadro
 * punteado y con su rótulo, para que no se confunda nunca con la muestra.
 */
const props = defineProps<{
  muestreoId: number
  /** Los números de registro sorteados en la muestra, para marcar los que coinciden. */
  posicionesMuestra: number[]
  soloLectura?: boolean
}>()

const prueba = usePruebaMuestreo(() => props.muestreoId)
const ejecutar = useEjecutarPrueba(() => props.muestreoId)
const semilla = ref<number | null>(null)

const datos = computed(() => prueba.data.value ?? null)
const hayPrueba = computed(() => !!datos.value?.ejecutadoEn)
const enLaMuestra = computed(() => new Set(props.posicionesMuestra))

/*
 * La tabla de la prueba (2026-10-05, pedido del autor: «que se pueda ver la tabla generada aparte»): las mismas
 * columnas del Excel que la de la muestra, y si cada registro está también en ella. Los registros de la prueba no
 * tienen `id` (no se guardan como muestra), así que la clave es su lugar en la lista: con duplicados, un registro
 * puede salir dos veces.
 */
const columnas = computed(() => columnasDeLaPoblacion(datos.value?.columnas, datos.value?.etiquetas))
const filas = computed(() =>
  (datos.value?.elementos ?? []).map((e, i) => ({
    ...e,
    clave: `${e.posicion}-${i}`,
    coincide: enLaMuestra.value.has(e.posicion ?? -1),
  })),
)
const seReproduce = computed(
  () =>
    !!datos.value?.mismaSemilla &&
    datos.value.coincidenConLaMuestra != null &&
    datos.value.coincidenConLaMuestra === datos.value.sorteadosEnLaMuestra &&
    datos.value.elementos.length === datos.value.sorteadosEnLaMuestra,
)

/**
 * `'campo'`: la semilla escrita. El `InputNumber` de PrimeVue pasa el valor al modelo recién al salir del campo, así
 * que se le quita el foco y se espera a que llegue antes de leerlo: si no, una semilla recién escrita se perdía y la
 * prueba salía al azar (lo encontró la verificación en el navegador).
 */
async function probar(conSemilla: number | null | 'campo') {
  if (conSemilla === 'campo') {
    const activo = document.activeElement
    if (activo instanceof HTMLElement) activo.blur()
    await nextTick()
    conSemilla = semilla.value
  }
  try {
    await ejecutar.mutateAsync(conSemilla)
  } catch (e) {
    mostrarError(e, 'No se pudo hacer el sorteo de prueba')
  }
}
</script>

<template>
  <section class="sorteo-prueba" aria-labelledby="titulo-sorteo-prueba" data-testid="sorteo-prueba">
    <div class="flex flex-wrap items-center gap-2">
      <h3 id="titulo-sorteo-prueba" class="text-sm font-bold">
        <i class="pi pi-sync mr-1.5" aria-hidden="true" />Sorteo de prueba
      </h3>
      <span class="etiqueta-prueba">No reemplaza la muestra</span>
    </div>
    <p class="mt-1 text-xs texto-secundario">
      Los mismos parámetros que la muestra, con otra semilla o con la principal para comprobar que el sorteo se
      reproduce. Aquí se ve la última; todas quedan en el historial de sorteos.
    </p>

    <div v-if="!soloLectura" class="mt-3 flex flex-wrap items-end gap-2">
      <div class="flex flex-col gap-1">
        <label for="semilla-prueba" class="text-xs font-semibold texto-secundario">Semilla de prueba</label>
        <CampoNumero
          v-model="semilla"
          input-id="semilla-prueba"
          :max-fraction-digits="0"
          :use-grouping="false"
          placeholder="Al azar"
          class="w-48"
        />
      </div>
      <Button
        type="button"
        label="Probar"
        icon="pi pi-play"
        size="small"
        outlined
        :loading="ejecutar.isPending.value"
        data-testid="probar-semilla"
        @click="probar('campo')"
      />
      <Button
        v-if="datos?.semillaPrincipal != null"
        type="button"
        :label="`Probar con la principal (${datos.semillaPrincipal})`"
        icon="pi pi-replay"
        size="small"
        text
        :disabled="ejecutar.isPending.value"
        data-testid="probar-principal"
        @click="probar(datos.semillaPrincipal)"
      />
    </div>

    <div v-if="hayPrueba && datos" class="mt-4 flex flex-col gap-3" data-testid="resultado-prueba">
      <p class="text-sm">
        Semilla <strong data-testid="semilla-de-prueba">{{ datos.semilla }}</strong>
        <span class="texto-secundario"> · {{ formatearFechaHora(datos.ejecutadoEn) }}</span>
        <span v-if="datos.partidasEspecificas" class="texto-secundario">
          · más {{ datos.partidasEspecificas }} partidas específicas, las mismas que en la muestra
        </span>
      </p>

      <Message
        v-if="datos.coincidenConLaMuestra == null"
        severity="secondary"
        size="small"
        :closable="false"
      >
        Todavía no hay muestra con que compararla.
      </Message>
      <Message v-else-if="seReproduce" severity="success" size="small" :closable="false" data-testid="se-reproduce">
        Coincide entera con la muestra: con la semilla principal, el sorteo se reproduce.
      </Message>
      <Message v-else severity="info" size="small" :closable="false" data-testid="coincidencias">
        Coincide con la muestra en {{ datos.coincidenConLaMuestra }} de {{ datos.elementos.length }} registros.
      </Message>

      <DataTable
        :value="filas"
        size="small"
        class="tabla-poblacion text-sm"
        data-key="clave"
        striped-rows
        scrollable
        scroll-height="24rem"
        :row-class="(e: ElementoMuestra & { coincide: boolean }) => ({ 'fila-coincide': e.coincide })"
        data-testid="tabla-prueba"
      >
        <Column v-if="datos.coincidenConLaMuestra != null" header="En la muestra" class="w-36">
          <template #body="{ data }">
            <Tag v-if="data.coincide" value="También" icon="pi pi-check" severity="info" />
            <span v-else class="texto-secundario">No</span>
          </template>
        </Column>
        <Column field="posicion" header="Reg." class="w-20">
          <template #body="{ data }">
            <span class="registro-pildora">{{ data.posicion }}</span>
          </template>
        </Column>
        <Column
          v-for="col in columnas"
          :key="col.clave"
          :header="col.titulo"
          :header-class="col.esImporte ? 'whitespace-nowrap text-right' : 'whitespace-nowrap'"
          :body-class="col.esImporte ? 'text-right tabular-nums whitespace-nowrap font-semibold' : ''"
        >
          <template #body="{ data }">{{ formatearCelda(col.valor(data), col.esImporte) }}</template>
        </Column>
      </DataTable>
    </div>
  </section>
</template>
