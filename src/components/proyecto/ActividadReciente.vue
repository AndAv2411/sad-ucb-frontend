<script setup lang="ts">
import { computed, toRef } from 'vue'
import { useRouter } from 'vue-router'
import Card from 'primevue/card'
import Button from 'primevue/button'
import EsqueletoLista from '@/components/esqueleto/EsqueletoLista.vue'
import ErrorDeCarga from '@/components/ErrorDeCarga.vue'
import EstadoVacio from '@/components/EstadoVacio.vue'
import LineaActividad from '@/components/proyecto/LineaActividad.vue'
import { useActividadProyecto } from '@/composables/useActividad'

/**
 * Lo último que pasó en el proyecto (bitácora del proyecto, V59, pedido del autor del 2026-10-09), en la pantalla del
 * proyecto; «Ver toda la bitácora» abre la pantalla completa con filtros. La ve todo el equipo.
 */
const props = defineProps<{ proyectoId: number }>()

const ULTIMAS = 8
const router = useRouter()
const actividad = useActividadProyecto(toRef(props, 'proyectoId'), 0, undefined, ULTIMAS)
const entradas = computed(() => actividad.data.value?.content ?? [])
const ahora = computed(() => (actividad.dataUpdatedAt.value ? new Date(actividad.dataUpdatedAt.value) : new Date()))
</script>

<template>
  <Card data-testid="actividad-reciente">
    <template #title><i class="titulo-icono pi pi-history" aria-hidden="true" />Actividad reciente</template>
    <template #content>
      <EsqueletoLista v-if="actividad.isPending.value" :filas="4" />

      <ErrorDeCarga v-else-if="actividad.isError.value" :consulta="actividad" mensaje="No se pudo cargar la actividad." />

      <EstadoVacio
        v-else-if="!entradas.length"
        icono="pi pi-history"
        titulo="Todavía no hay actividad"
        detalle="Aquí aparecen las firmas, las preguntas, los archivos y los cambios del equipo."
        compacto
      />

      <ul v-else class="lista-actividad">
        <LineaActividad v-for="e in entradas" :key="e.id" :entrada="e" :proyecto-id="proyectoId" :ahora="ahora" />
      </ul>

      <Button
        v-if="!actividad.isPending.value && !actividad.isError.value"
        label="Ver toda la bitácora"
        icon="pi pi-arrow-right"
        icon-pos="right"
        severity="secondary"
        outlined
        size="small"
        class="mt-4 w-full"
        data-testid="ver-bitacora"
        @click="router.push({ name: 'proyecto-bitacora', params: { id: proyectoId } })"
      />
    </template>
  </Card>
</template>
