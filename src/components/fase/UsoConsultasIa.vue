<script setup lang="ts">
import type { UsoConsultasIa } from '@/api/fases'

/** Cuántas consultas a la IA le quedan al proyecto. Sin límite, o mientras carga, no muestra nada. */
defineProps<{ uso?: UsoConsultasIa }>()
</script>

<template>
  <p v-if="uso && uso.limite > 0" class="text-sm texto-secundario" data-testid="uso-consultas-ia">
    <template v-if="uso.restantes > 0">
      {{ uso.restantes === 1 ? 'Queda 1' : `Quedan ${uso.restantes}` }} de {{ uso.limite }} consultas a la IA en este
      proyecto.
    </template>
    <template v-else>Este proyecto ya usó sus {{ uso.limite }} consultas a la IA.</template>
  </p>
</template>
