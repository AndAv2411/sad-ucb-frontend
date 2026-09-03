<script setup lang="ts">
import PageHeader from '@/components/PageHeader.vue'
import ViewPendiente from '@/components/ViewPendiente.vue'

defineProps<{ id: string }>()
</script>

<template>
  <PageHeader titulo="Proyecto" :subtitulo="`#${id}`" />
  <ViewPendiente
    titulo="Detalle del proyecto e índice de fases"
    nota="GET /proyectos/{id} + GET /proyectos/{id}/fases (progreso % y estado por fase padre). Desde acá se entra a cada sub-fase: formulario, subida de evidencias, o ambos, según el catálogo. Máquina de estados: preparar (operativo) / aprobar / observar (revisor)."
  />
</template>
