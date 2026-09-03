<script setup lang="ts">
import PageHeader from '@/components/PageHeader.vue'
import ViewPendiente from '@/components/ViewPendiente.vue'
</script>

<template>
  <PageHeader titulo="Usuarios" subtitulo="Solo SUPERADMIN" />
  <ViewPendiente
    titulo="Gestión de usuarios"
    nota="GET /usuarios (paginado: ID, nombre, email, estado, rol), POST /usuarios, PUT /usuarios/{id}, DELETE /usuarios/{id} (borrado lógico → activo = false)."
  />
</template>
