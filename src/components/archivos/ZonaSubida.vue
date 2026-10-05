<script setup lang="ts">
import { ref } from 'vue'
import { archivoSoltado } from '@/lib/archivos'

/**
 * Dónde se sube un archivo (2026-10-02, pedido del autor: «mejorar el aspecto de las pantallas de subida de
 * archivos»): una zona que se puede **arrastrar y soltar** o pulsar para elegir el archivo. Reemplaza al botón
 * «Subir archivo» suelto, que no decía qué se podía subir ni cuánto podía pesar.
 *
 * Es un `<button>`: se alcanza con el teclado y Enter o Espacio abren el selector, como antes. Solo entrega el archivo
 * (`elegir`); validarlo y subirlo es cosa de quien la usa, que sabe qué acepta. Al soltar varios, se toma el primero.
 */
const props = withDefaults(
  defineProps<{
    /** Tipos que ofrece el selector (`accept`). Lo que se suelta no pasa por este filtro: lo valida quien la usa. */
    accept: string
    /** La acción, en una frase: «Sube un documento de respaldo». */
    texto?: string
    /** Qué se acepta: «PDF, imagen, Word o Excel. Hasta 25 MB». */
    detalle?: string
    cargando?: boolean
    deshabilitada?: boolean
    /** Más baja, para dentro de una lista o de un ciclo. */
    compacta?: boolean
    /** El nombre accesible, si el texto visible no alcanza («Subir el cuestionario al ciclo Compras»). */
    etiquetaAccesible?: string
  }>(),
  {
    texto: 'Arrastra un archivo acá',
    detalle: undefined,
    cargando: false,
    deshabilitada: false,
    compacta: false,
    etiquetaAccesible: undefined,
  },
)

const emit = defineEmits<{ elegir: [archivo: File] }>()

const input = ref<HTMLInputElement | null>(null)
/** Mientras se arrastra algo encima: la zona se ilumina. Cuenta entradas porque los hijos disparan `dragleave`. */
const encima = ref(0)

function abrir() {
  if (!props.deshabilitada && !props.cargando) input.value?.click()
}

function alElegir(evento: Event) {
  const el = evento.target as HTMLInputElement
  const archivo = el.files?.[0]
  el.value = '' // permite volver a elegir el mismo archivo
  if (archivo) emit('elegir', archivo)
}

function alSoltar(evento: DragEvent) {
  encima.value = 0
  if (props.deshabilitada || props.cargando) return
  const archivo = archivoSoltado(evento.dataTransfer)
  if (archivo) emit('elegir', archivo)
}
</script>

<template>
  <button
    type="button"
    class="zona-subida"
    :class="{ 'zona-encima': encima > 0, 'zona-compacta': compacta, 'zona-cargando': cargando }"
    :disabled="deshabilitada"
    :aria-busy="cargando"
    :aria-label="etiquetaAccesible"
    data-testid="zona-subida"
    @click="abrir"
    @dragenter.prevent="encima++"
    @dragover.prevent
    @dragleave="encima = Math.max(0, encima - 1)"
    @drop.prevent="alSoltar"
  >
    <span class="zona-icono" aria-hidden="true">
      <i :class="cargando ? 'pi pi-spin pi-spinner' : 'pi pi-cloud-upload'" />
    </span>
    <span class="min-w-0 text-left">
      <span class="block font-semibold text-surface-900 dark:text-surface-0">
        <template v-if="cargando">Subiendo…</template>
        <template v-else>
          {{ texto }} o <span class="zona-enlace">elígelo</span>
        </template>
      </span>
      <span v-if="detalle" class="block text-xs texto-secundario">{{ detalle }}</span>
    </span>
    <input
      ref="input"
      type="file"
      class="hidden"
      tabindex="-1"
      aria-hidden="true"
      :accept="accept"
      @change="alElegir"
    />
  </button>
</template>
