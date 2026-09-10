<script setup lang="ts">
import { computed } from 'vue'
import Button from 'primevue/button'
import EsqueletoTabla from '@/components/esqueleto/EsqueletoTabla.vue'
import DataTable from 'primevue/datatable'
import Column from 'primevue/column'
import Tag from 'primevue/tag'
import { useResultadoMuestreo, useConfirmarMuestreo } from '@/composables/useMuestreo'
import { mostrarError } from '@/lib/errores'
import { toastExito } from '@/lib/toast'
import { formatearMonto } from '@/lib/formato'
import ErrorDeCarga from '@/components/ErrorDeCarga.vue'

/**
 * Paso C del muestreo (4.2): la muestra seleccionada.
 *
 * Cada elemento viene marcado como **partida específica** (elegida a mano por
 * el auditor) o **aleatorio** (salido de la selección sistemática). Distinguirlo
 * importa: son dos criterios distintos y el papel de trabajo debe poder
 * justificarlos por separado.
 *
 * **Confirmar no manda la fase a revisión.** El backend solo valida que
 * `ejecutar` haya corrido; el cambio de estado es la acción del encabezado. Se
 * dice explícitamente para que nadie crea que ya entregó el trabajo.
 */
const props = defineProps<{ faseId: number; bloqueado?: boolean }>()

const query = useResultadoMuestreo(() => props.faseId)
const confirmar = useConfirmarMuestreo(() => props.faseId)

const soloLectura = computed(() => props.bloqueado === true)
const elementos = computed(() => query.data.value ?? [])

const resumen = computed(() => {
  const especificas = elementos.value.filter((e) => e.tipo === 'PARTIDA_ESPECIFICA')
  const aleatorios = elementos.value.filter((e) => e.tipo === 'ALEATORIO')
  const total = elementos.value.reduce((s, e) => s + (e.saldo ?? 0), 0)
  return { especificas: especificas.length, aleatorios: aleatorios.length, total }
})

async function onConfirmar() {
  try {
    await confirmar.mutateAsync()
    toastExito('La muestra quedó confirmada.', 'Muestreo')
  } catch (e) {
    mostrarError(e)
  }
}
</script>

<template>
  <div class="flex flex-col gap-4">
    <EsqueletoTabla v-if="query.isPending.value" :filas="4" />

    <ErrorDeCarga v-else-if="query.isError.value" :consulta="query" mensaje="No se pudo cargar el resultado." />

    <p v-else-if="!elementos.length" class="text-sm text-surface-600 dark:text-surface-400 py-2">
      Todavía no se ejecutó el muestreo, así que no hay elementos seleccionados.
    </p>

    <template v-else>
      <div
        class="rounded-lg bg-surface-100 dark:bg-surface-800 p-3 flex flex-wrap gap-x-6 gap-y-1 text-sm"
      >
        <span>
          <span class="text-surface-600 dark:text-surface-400">Elementos:</span>
          <strong class="tabular-nums"> {{ elementos.length }}</strong>
        </span>
        <span>
          <span class="text-surface-600 dark:text-surface-400">Partidas específicas:</span>
          <strong class="tabular-nums"> {{ resumen.especificas }}</strong>
        </span>
        <span>
          <span class="text-surface-600 dark:text-surface-400">Aleatorios:</span>
          <strong class="tabular-nums"> {{ resumen.aleatorios }}</strong>
        </span>
        <span>
          <span class="text-surface-600 dark:text-surface-400">Monto de la muestra:</span>
          <strong class="tabular-nums"> {{ formatearMonto(resumen.total) }}</strong>
        </span>
      </div>

      <DataTable :value="elementos" data-key="id" class="text-sm" paginator :rows="20">
        <Column field="numeroRegistro" header="N°" class="w-20" />
        <Column field="cliente" header="Cliente" />
        <Column header="Saldo" class="w-40">
          <template #body="{ data }">
            <span class="tabular-nums">{{ formatearMonto(data.saldo ?? 0) }}</span>
          </template>
        </Column>
        <Column header="Criterio" class="w-44">
          <template #body="{ data }">
            <Tag
              :value="data.tipo === 'PARTIDA_ESPECIFICA' ? 'Partida específica' : 'Aleatorio'"
              :severity="data.tipo === 'PARTIDA_ESPECIFICA' ? 'warn' : 'secondary'"
            />
          </template>
        </Column>
      </DataTable>

      <div v-if="!soloLectura" class="flex flex-wrap items-center justify-end gap-3">
        <span class="text-xs text-surface-600 dark:text-surface-400">
          Confirmar deja constancia de la muestra. No envía la fase a revisión: eso se hace con
          «Marcar preparada», arriba.
        </span>
        <Button
          label="Confirmar muestra"
          icon="pi pi-check"
          :loading="confirmar.isPending.value"
          @click="onConfirmar"
        />
      </div>
    </template>
  </div>
</template>
