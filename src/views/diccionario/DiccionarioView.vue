<script setup lang="ts">
import PageHeader from '@/components/PageHeader.vue'
import ViewPendiente from '@/components/ViewPendiente.vue'
</script>

<template>
  <PageHeader titulo="Diccionario" subtitulo="Plantillas, normativa y videos" />
  <ViewPendiente
    titulo="Diccionario de documentos"
    nota="GET /diccionario (lectura abierta a cualquier autenticado). categoria = DOCUMENTO (archivo descargable, usar descargarArchivo) o VIDEO (enlace externo YouTube/Drive/Vimeo). Escritura POST/DELETE solo SUPERADMIN."
  />
</template>
