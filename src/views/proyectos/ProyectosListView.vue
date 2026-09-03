<script setup lang="ts">
import PageHeader from '@/components/PageHeader.vue'
import ViewPendiente from '@/components/ViewPendiente.vue'
</script>

<template>
  <PageHeader titulo="Proyectos" subtitulo="Encargos de auditoría" />
  <ViewPendiente
    titulo="Listado de proyectos"
    nota="GET /proyectos (autoscoped al usuario del token). Crear vía POST /proyectos: datos generales + miembros con rol; el backend siembra las 11 sub-fases. Borrar: solo revisor."
  />
</template>
