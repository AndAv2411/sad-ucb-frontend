<script setup lang="ts">
import IconoArchivo from '@/components/archivos/IconoArchivo.vue'
import { formatearFechaHora } from '@/lib/fecha'
import { formatearBytes } from '@/lib/formato'

/**
 * Una fila de una lista de archivos cargados (2026-10-02): el ícono de su tipo, el nombre, la descripción si la tiene y
 * una línea con el tamaño, quién lo subió y cuándo. Las acciones (versiones, descargar, eliminar) van en el slot
 * `acciones`, porque cambian según la pantalla. La misma fila en las evidencias, los ciclos de 3.1 y 3.2 y el MPA.
 */
defineProps<{
  nombre: string
  mime?: string | null
  descripcion?: string | null
  tamanoBytes?: number | null
  autor?: string | null
  fecha?: string | null
}>()
</script>

<template>
  <li class="archivo-item">
    <IconoArchivo :nombre="nombre" :mime="mime" />
    <div class="min-w-[9rem] flex-1">
      <p class="font-semibold break-all text-surface-900 dark:text-surface-0" :title="nombre">{{ nombre }}</p>
      <p v-if="descripcion" class="text-sm whitespace-pre-line text-surface-700 dark:text-surface-200">
        {{ descripcion }}
      </p>
      <p class="mt-0.5 flex flex-wrap items-center gap-x-2 text-xs texto-secundario">
        <span v-if="tamanoBytes != null" class="tabular-nums">{{ formatearBytes(tamanoBytes) }}</span>
        <template v-if="autor">
          <span aria-hidden="true">·</span><span>{{ autor }}</span>
        </template>
        <template v-if="fecha">
          <span aria-hidden="true">·</span><span>{{ formatearFechaHora(fecha) }}</span>
        </template>
      </p>
      <slot name="extra" />
    </div>
    <!-- Con muchas acciones en un espacio angosto, bajan a su propia línea en vez de aplastar el nombre (2026-10-06). -->
    <div v-if="$slots.acciones" class="ml-auto flex shrink-0 items-center gap-1">
      <slot name="acciones" />
    </div>
  </li>
</template>
