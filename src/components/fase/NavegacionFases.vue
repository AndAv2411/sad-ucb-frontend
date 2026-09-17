<script setup lang="ts">
import { computed } from 'vue'
import { RouterLink } from 'vue-router'
import { useIndiceFases } from '@/composables/useFases'
import { faseVecinas } from '@/lib/fases'

/**
 * Pasar a la sub-fase anterior o siguiente sin volver al proyecto (pedido del
 * usuario, 2026-09-16: desde la 4.2, ir directo a la 4.1 o a la 4.3).
 *
 * Son enlaces y no botones: es navegación pura, así que se pueden abrir en otra
 * pestaña y el lector de pantalla los anuncia como lo que son. Si hay cambios
 * sin guardar, el aviso de `FaseView` salta igual, porque pasa por el router.
 *
 * Usa el mismo índice que la portada del proyecto: si ya se abrió, no pide
 * nada nuevo.
 */
const props = defineProps<{
  proyectoId: number
  faseId: number
  /** Solo los códigos: la versión de arriba, que comparte fila con "Volver al proyecto". */
  compacto?: boolean
}>()

const indice = useIndiceFases(() => props.proyectoId)
const vecinas = computed(() => faseVecinas(indice.data.value, props.faseId))

const destino = (id: number) => ({ name: 'fase', params: { id: props.proyectoId, faseId: id } })

const claseEnlace =
  'group flex min-w-0 items-center gap-2 rounded-md px-2 py-1.5 text-sm text-surface-700 dark:text-surface-200 ' +
  'transition-colors duration-150 hover:bg-surface-100 dark:hover:bg-surface-800 ' +
  'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary-500'
</script>

<template>
  <nav
    v-if="vecinas.anterior || vecinas.siguiente"
    :aria-label="compacto ? 'Sub-fases vecinas (arriba)' : 'Sub-fases vecinas'"
    class="flex items-center gap-2"
    :class="compacto ? 'justify-end' : 'justify-between'"
  >
    <RouterLink
      v-if="vecinas.anterior"
      :to="destino(vecinas.anterior.id)"
      :class="claseEnlace"
      :aria-label="`Sub-fase anterior: ${vecinas.anterior.codigo} ${vecinas.anterior.nombre}`"
    >
      <i class="pi pi-arrow-left text-xs shrink-0" />
      <span class="font-medium tabular-nums shrink-0">{{ vecinas.anterior.codigo }}</span>
      <!-- En pantallas chicas solo el código: los dos nombres juntos no entran. -->
      <span v-if="!compacto" class="hidden sm:inline truncate">{{ vecinas.anterior.nombre }}</span>
    </RouterLink>
    <!-- Hueco para que "siguiente" quede a la derecha también en la 1.1. -->
    <span v-else-if="!compacto" />

    <RouterLink
      v-if="vecinas.siguiente"
      :to="destino(vecinas.siguiente.id)"
      :class="claseEnlace"
      :aria-label="`Sub-fase siguiente: ${vecinas.siguiente.codigo} ${vecinas.siguiente.nombre}`"
    >
      <span v-if="!compacto" class="hidden sm:inline truncate">{{ vecinas.siguiente.nombre }}</span>
      <span class="font-medium tabular-nums shrink-0">{{ vecinas.siguiente.codigo }}</span>
      <i class="pi pi-arrow-right text-xs shrink-0" />
    </RouterLink>
  </nav>
</template>
