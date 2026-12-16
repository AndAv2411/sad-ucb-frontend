<script setup lang="ts">
import { computed } from 'vue'
import Column from 'primevue/column'
import DataTable from 'primevue/datatable'
import Tag from 'primevue/tag'
import ErrorDeCarga from '@/components/ErrorDeCarga.vue'
import { useHistorialSorteos } from '@/composables/useMuestreo'
import { formatearFechaHora } from '@/lib/fecha'
import { resumirRegistros } from '@/lib/muestreo'
import type { SorteoHistorial } from '@/api/muestreo'

/**
 * El historial de sorteos de un muestreo (V75; sugerencia del tribunal en la defensa del 2026-12-10, respaldada por el
 * Dr. Mendoza). Cada «Sortear» y cada sorteo de prueba, con quién y cuándo, los parámetros que tenía entonces y la
 * justificación del tamaño. Nada se borra al volver a sortear: el docente, como revisor, ve cuántas veces se sorteó y
 * con qué semillas, y si la muestra vigente salió del primer intento.
 *
 * Solo lectura para todos: es un registro, no algo que se edite.
 */
const props = defineProps<{ muestreoId: number }>()

const query = useHistorialSorteos(() => props.muestreoId)
const sorteos = computed(() => query.data.value ?? [])

const resumen = computed(() => {
  const muestras = sorteos.value.filter((s) => s.tipo === 'MUESTRA').length
  const pruebas = sorteos.value.length - muestras
  const partes = [
    `${muestras} ${muestras === 1 ? 'sorteo dio' : 'sorteos dieron'} una muestra`,
    `${pruebas} ${pruebas === 1 ? 'fue de prueba' : 'fueron de prueba'}`,
  ]
  return `${sorteos.value.length} ${sorteos.value.length === 1 ? 'sorteo' : 'sorteos'}: ${partes.join(' y ')}.`
})

function rango(s: SorteoHistorial): string {
  return `${s.registroDesde}–${s.registroHasta} de ${s.registrosPoblacion}`
}
</script>

<template>
  <section class="historial-sorteos" aria-labelledby="titulo-historial-sorteos" data-testid="historial-sorteos">
    <h3 id="titulo-historial-sorteos" class="text-sm font-bold">
      <i class="pi pi-history mr-1.5" aria-hidden="true" />Historial de sorteos
    </h3>
    <p class="mt-1 text-xs texto-secundario">
      Todos los sorteos de este muestreo, los que dieron una muestra y los de prueba, con la justificación del tamaño
      que había en ese momento. No se borran al volver a sortear.
    </p>

    <ErrorDeCarga
      v-if="query.isError.value"
      :consulta="query"
      mensaje="No se pudo cargar el historial de sorteos."
      class="mt-3"
    />

    <p v-else-if="!query.isPending.value && sorteos.length === 0" class="mt-3 text-sm texto-secundario" data-testid="historial-vacio">
      Todavía no se hizo ningún sorteo.
    </p>

    <template v-else-if="sorteos.length">
      <p class="mt-3 text-sm" data-testid="historial-resumen">{{ resumen }}</p>
      <DataTable
        :value="sorteos"
        data-key="id"
        size="small"
        class="mt-2 text-sm"
        striped-rows
        scrollable
        scroll-height="28rem"
        data-testid="tabla-historial"
      >
        <Column header="Fecha" class="min-w-24">
          <template #body="{ data }">{{ formatearFechaHora(data.ejecutadoEn) }}</template>
        </Column>
        <Column header="Tipo" class="whitespace-nowrap">
          <template #body="{ data }">
            <div class="flex flex-wrap gap-1">
              <Tag v-if="data.tipo === 'MUESTRA'" value="Muestra" severity="info" />
              <span v-else class="etiqueta-prueba">Prueba</span>
              <Tag v-if="data.vigente" value="Vigente" icon="pi pi-check" severity="success" data-testid="sorteo-vigente" />
            </div>
          </template>
        </Column>
        <Column header="Quién" class="min-w-32">
          <template #body="{ data }">{{ data.usuarioNombre ?? '—' }}</template>
        </Column>
        <Column header="Tamaño" class="text-right tabular-nums" header-class="text-right">
          <template #body="{ data }">
            {{ data.tamanoMuestra }}
            <span v-if="data.partidasEspecificas" class="block text-xs texto-secundario whitespace-nowrap">
              + {{ data.partidasEspecificas }} partidas
            </span>
          </template>
        </Column>
        <Column header="Semilla" class="tabular-nums">
          <template #body="{ data }">{{ data.semilla }}</template>
        </Column>
        <Column header="Rango" class="whitespace-nowrap tabular-nums">
          <template #body="{ data }">
            {{ rango(data) }}
            <span v-if="data.permitirDuplicados" class="block text-xs texto-secundario">con duplicados</span>
          </template>
        </Column>
        <Column header="Registros sorteados" class="min-w-32">
          <template #body="{ data }">
            <span class="tabular-nums">{{ resumirRegistros(data.posiciones) }}</span>
          </template>
        </Column>
        <Column header="Justificación del tamaño" class="min-w-56">
          <template #body="{ data }">
            <span v-if="data.justificacion" class="whitespace-pre-line">{{ data.justificacion }}</span>
            <span v-else class="texto-secundario">Sin justificación</span>
          </template>
        </Column>
      </DataTable>
    </template>
  </section>
</template>
