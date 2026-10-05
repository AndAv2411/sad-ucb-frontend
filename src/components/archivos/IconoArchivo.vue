<script setup lang="ts">
import { computed } from 'vue'
import { tipoDeArchivo } from '@/lib/archivos'

/**
 * El ícono de un archivo según su tipo (2026-10-02): rojo el PDF, azul el Word, verde el Excel, violeta la imagen,
 * con la extensión en una etiqueta. De un vistazo se sabe qué es cada archivo de una lista sin leer el nombre entero.
 * Decorativo: el nombre del archivo, al lado, es lo que se lee.
 */
const props = withDefaults(
  defineProps<{ nombre: string; mime?: string | null; grande?: boolean; /** Del tamaño del texto, sin la etiqueta. */ chico?: boolean }>(),
  { mime: null, grande: false, chico: false },
)

const tipo = computed(() => tipoDeArchivo(props.nombre, props.mime))
</script>

<template>
  <span
    class="icono-archivo"
    :class="[`familia-${tipo.familia}`, { 'icono-archivo-grande': grande, 'icono-archivo-chico': chico }]"
    aria-hidden="true"
    :title="tipo.descripcion"
  >
    <i :class="tipo.icono" />
    <span v-if="tipo.extension && !chico" class="icono-archivo-ext">{{ tipo.extension }}</span>
  </span>
</template>
