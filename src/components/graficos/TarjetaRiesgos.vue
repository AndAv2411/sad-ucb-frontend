<script setup lang="ts">
import Card from 'primevue/card'
import ErrorDeCarga from '@/components/ErrorDeCarga.vue'
import EsqueletoTabla from '@/components/esqueleto/EsqueletoTabla.vue'
import ResumenRiesgos from '@/components/graficos/ResumenRiesgos.vue'
import { useRiesgos } from '@/composables/useRiesgos'

/** Los riesgos de una sub-fase 4.3 en números, en su tarjeta (B3, 2026-10-05): en la propia 4.3 y en el panel del proyecto. */
const props = withDefaults(defineProps<{ faseId: number; titulo?: string }>(), { titulo: 'Riesgos en números' })

const riesgos = useRiesgos(() => props.faseId)
</script>

<template>
  <Card>
    <template #title><i class="titulo-icono pi pi-chart-bar" aria-hidden="true" />{{ titulo }}</template>
    <template #content>
      <EsqueletoTabla v-if="riesgos.isPending.value" :filas="3" />
      <ErrorDeCarga v-else-if="riesgos.isError.value" :consulta="riesgos" mensaje="No se pudieron cargar los riesgos." />
      <ResumenRiesgos v-else :riesgos="riesgos.data.value ?? []" />
    </template>
  </Card>
</template>
