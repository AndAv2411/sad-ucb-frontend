<script setup lang="ts">
import { computed, ref } from 'vue'
import { useRouter } from 'vue-router'
import DataTable, { type DataTablePageEvent } from 'primevue/datatable'
import Column from 'primevue/column'
import Button from 'primevue/button'
import Tag from 'primevue/tag'
import Message from 'primevue/message'
import ProgressSpinner from 'primevue/progressspinner'
import PageHeader from '@/components/PageHeader.vue'
import { useProyectos } from '@/composables/useProyectos'
import { mensajeError } from '@/lib/errores'
import {
  ETIQUETA_ESTADO_PROYECTO,
  SEVERIDAD_ESTADO_PROYECTO,
  type EstadoProyecto,
} from '@/types/domain'
import type { ProyectoListItem } from '@/api/proyectos'

/**
 * Figura 19 — Lista de proyectos.
 * `GET /proyectos` es autoscoped: un usuario ve solo donde es miembro,
 * SUPERADMIN ve todos. Paginado del lado del servidor (Pageable de Spring).
 */
const router = useRouter()

const TAMANO = 10
const pagina = ref(0)
const query = useProyectos(pagina, TAMANO)

const filas = computed(() => query.data.value?.content ?? [])
const total = computed(() => query.data.value?.page.totalElements ?? 0)
const primeraFila = computed(() => pagina.value * TAMANO)

function onPagina(evento: DataTablePageEvent) {
  pagina.value = evento.page
}

function abrir(proyecto: ProyectoListItem) {
  router.push({ name: 'proyecto-detalle', params: { id: proyecto.id } })
}
</script>

<template>
  <PageHeader titulo="Proyectos" subtitulo="Encargos de auditoría">
    <template #acciones>
      <Button
        label="Nuevo proyecto"
        icon="pi pi-plus"
        @click="router.push({ name: 'proyecto-nuevo' })"
      />
    </template>
  </PageHeader>

  <div v-if="query.isPending.value" class="flex justify-center py-12">
    <ProgressSpinner style="width: 2.5rem; height: 2.5rem" />
  </div>

  <Message v-else-if="query.isError.value" severity="error" class="flex items-center gap-4">
    <span>{{ mensajeError(query.error.value) }}</span>
    <Button size="small" text label="Reintentar" @click="query.refetch()" />
  </Message>

  <div
    v-else-if="!total"
    class="rounded-lg border border-dashed border-surface-300 dark:border-surface-700 py-14 text-center"
  >
    <i class="pi pi-folder-open text-3xl text-surface-400" />
    <p class="mt-3 text-surface-600 dark:text-surface-300">
      Todavía no participas en ningún proyecto.
    </p>
    <p class="text-sm text-surface-500 mt-1">
      Crea uno o espera a que un colega te invite a su equipo.
    </p>
    <Button
      label="Crear el primero"
      icon="pi pi-plus"
      class="mt-4"
      @click="router.push({ name: 'proyecto-nuevo' })"
    />
  </div>

  <DataTable
    v-else
    :value="filas"
    lazy
    paginator
    :rows="TAMANO"
    :first="primeraFila"
    :total-records="total"
    :loading="query.isFetching.value"
    data-key="id"
    row-hover
    class="text-sm"
    @page="onPagina"
    @row-click="abrir($event.data)"
  >
    <Column field="nombre" header="Proyecto">
      <template #body="{ data }">
        <span class="font-medium text-surface-900 dark:text-surface-0">{{ data.nombre }}</span>
      </template>
    </Column>
    <Column field="razonSocial" header="Entidad auditada" />
    <Column field="estado" header="Estado" class="w-40">
      <template #body="{ data }">
        <Tag
          :value="ETIQUETA_ESTADO_PROYECTO[data.estado as EstadoProyecto]"
          :severity="SEVERIDAD_ESTADO_PROYECTO[data.estado as EstadoProyecto]"
        />
      </template>
    </Column>
    <Column class="w-12">
      <template #body>
        <i class="pi pi-chevron-right text-xs text-surface-400" />
      </template>
    </Column>
  </DataTable>
</template>

<style scoped>
:deep(.p-datatable-tbody > tr) {
  cursor: pointer;
}
</style>
