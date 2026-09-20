<script setup lang="ts">
import { computed, ref } from 'vue'
import Button from 'primevue/button'
import Dialog from 'primevue/dialog'
import Message from 'primevue/message'
import BaseIaDocumento from '@/components/diccionario/BaseIaDocumento.vue'
import { descargarDocumento, type DocumentoDiccionario } from '@/api/diccionario'
import { esEnlaceSeguro, urlIncrustable } from '@/lib/diccionario'
import { mostrarError } from '@/lib/errores'
import { formatearFecha } from '@/lib/fecha'

/**
 * Una entrada del diccionario. Las dos categorías se ven distinto porque se
 * consumen distinto: un `DOCUMENTO` se baja, un `VIDEO` se mira.
 *
 * El video se abre en un diálogo y no incrustado en la tarjeta: con una decena
 * de entradas serían una decena de `<iframe>` de YouTube cargando a la vez.
 *
 * Debajo del nombre va el lugar del documento en la base de la IA
 * (`BaseIaDocumento`): el estado y, para el ADMINISTRADOR, las acciones.
 */
const props = defineProps<{
  documento: DocumentoDiccionario
  puedeBorrar: boolean
  puedeGestionarIa: boolean
}>()
const emit = defineEmits<{ borrar: [documento: DocumentoDiccionario] }>()

const esVideo = computed(() => props.documento.categoria === 'VIDEO')
/** `null` si el proveedor no se reconoce: entonces solo queda el enlace externo. */
const incrustable = computed(() => (esVideo.value ? urlIncrustable(props.documento.url) : null))
const enlaceExterno = computed(() =>
  esVideo.value && esEnlaceSeguro(props.documento.url) ? props.documento.url : null,
)

const reproduciendo = ref(false)
const descargando = ref(false)

async function onDescargar() {
  descargando.value = true
  try {
    await descargarDocumento(props.documento)
  } catch (e) {
    mostrarError(e)
  } finally {
    descargando.value = false
  }
}
</script>

<template>
  <li
    class="flex items-start gap-3 rounded-lg border border-surface-200 dark:border-surface-800 p-3"
  >
    <i
      :class="esVideo ? 'pi pi-video' : 'pi pi-file'"
      class="text-surface-600 dark:text-surface-400 mt-0.5 shrink-0"
      aria-hidden="true"
    />

    <div class="min-w-0 flex-1">
      <p class="text-sm font-medium break-words">{{ documento.nombre }}</p>
      <p class="text-xs text-surface-600 dark:text-surface-400 mt-0.5">
        {{ esVideo ? 'Video' : 'Documento' }} · {{ formatearFecha(documento.subidoEn) }}
      </p>
      <BaseIaDocumento :documento="documento" :puede-gestionar="puedeGestionarIa" />
    </div>

    <div class="flex items-center gap-1 shrink-0">
      <template v-if="esVideo">
        <Button
          v-if="incrustable"
          label="Ver"
          icon="pi pi-play"
          size="small"
          outlined
          @click="reproduciendo = true"
        />
        <!--
          `rel="noopener noreferrer"` porque `target="_blank"` sin eso le da a la
          pestaña abierta acceso a `window.opener`.
        -->
        <a
          v-else-if="enlaceExterno"
          :href="enlaceExterno"
          target="_blank"
          rel="noopener noreferrer"
        >
          <Button label="Abrir" icon="pi pi-external-link" size="small" outlined />
        </a>
        <span v-else class="text-xs text-surface-600 dark:text-surface-400">Enlace inválido</span>
      </template>

      <Button
        v-else
        label="Descargar"
        icon="pi pi-download"
        size="small"
        outlined
        :loading="descargando"
        @click="onDescargar"
      />

      <Button
        v-if="puedeBorrar"
        icon="pi pi-trash"
        text
        rounded
        size="small"
        severity="danger"
        :aria-label="`Eliminar ${documento.nombre}`"
        v-tooltip.top="'Eliminar'"
        @click="emit('borrar', documento)"
      />
    </div>
  </li>

  <Dialog
    v-model:visible="reproduciendo"
    modal
    dismissable-mask
    :header="documento.nombre"
    class="w-[min(56rem,94vw)]"
  >
    <div v-if="incrustable" class="aspect-video w-full">
      <iframe
        :src="incrustable"
        :title="documento.nombre"
        class="w-full h-full rounded"
        frameborder="0"
        allow="accelerometer; clipboard-write; encrypted-media; picture-in-picture"
        allowfullscreen
      />
    </div>
    <Message v-else severity="warn" :closable="false">
      No se pudo preparar la reproducción de este enlace.
    </Message>

    <template #footer>
      <a v-if="enlaceExterno" :href="enlaceExterno" target="_blank" rel="noopener noreferrer">
        <Button label="Abrir en el sitio original" icon="pi pi-external-link" text size="small" />
      </a>
    </template>
  </Dialog>
</template>
