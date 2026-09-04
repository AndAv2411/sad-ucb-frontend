<script setup lang="ts">
import Tag from 'primevue/tag'
import { etiquetaEstadoFase, severidadEstadoFase, type EstadoFase } from '@/types/domain'

/**
 * `estado === null` no es "sin dato": es el estado inicial "Por iniciar".
 * Por eso siempre se pinta un tag, nunca se omite.
 */
defineProps<{ estado: EstadoFase }>()
</script>

<template>
  <Tag :value="etiquetaEstadoFase(estado)" :severity="severidadEstadoFase(estado)" />
</template>
