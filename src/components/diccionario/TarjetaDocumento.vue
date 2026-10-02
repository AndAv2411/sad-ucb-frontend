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
  puedeEditar?: boolean
  puedeGestionarIa: boolean
}>()
const emit = defineEmits<{
  borrar: [documento: DocumentoDiccionario]
  editar: [documento: DocumentoDiccionario]
}>()

/**
 * La descripción puede tener hasta 5.000 caracteres: en la tarjeta se ven las
 * primeras líneas, y el resto a pedido. Sin esto, una entrada con una
 * descripción larga empujaría todo el listado hacia abajo.
 */
const LARGO_PARA_PLEGAR = 180
const detalleLargo = computed(() => (props.documento.detalle?.length ?? 0) > LARGO_PARA_PLEGAR)
const detalleAbierto = ref(false)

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
    class="flex flex-wrap items-start gap-3 rounded-lg border border-surface-200 dark:border-surface-800 p-3 transition-colors duration-150 hover:border-primary-200 dark:hover:border-primary-800"
  >
    <!-- El tipo de entrada en un cuadro de color (2026-10-02): azul el documento, violeta el video. -->
    <span
      class="grid size-10 shrink-0 place-items-center rounded-lg ring-1"
      :class="
        esVideo
          ? 'bg-violet-50 text-violet-700 ring-violet-100 dark:bg-violet-400/15 dark:text-violet-300 dark:ring-violet-400/20'
          : 'bg-primary-50 text-primary-700 ring-primary-100 dark:bg-primary-400/15 dark:text-primary-300 dark:ring-primary-400/20'
      "
      aria-hidden="true"
    >
      <i :class="esVideo ? 'pi pi-video' : 'pi pi-file'" />
    </span>

    <!--
      En un celular no entraban el texto y los botones lado a lado: el texto quedaba en una columna de una letra
      (auditoría visual, 2026-10-02). Con `flex-wrap` y un ancho base para el texto, los botones bajan a su propio
      renglón cuando no hay lugar.
    -->
    <div class="min-w-0 flex-1 basis-48">
      <p class="text-sm font-medium break-words">{{ documento.nombre }}</p>
      <p class="text-xs texto-secundario mt-0.5">
        {{ esVideo ? 'Video' : 'Documento' }} · {{ formatearFecha(documento.subidoEn) }}
      </p>
      <template v-if="documento.detalle">
        <p
          data-testid="detalle"
          class="text-sm text-surface-700 dark:text-surface-300 mt-1.5 whitespace-pre-line break-words"
          :class="{ 'line-clamp-3': detalleLargo && !detalleAbierto }"
        >
          {{ documento.detalle }}
        </p>
        <Button
          v-if="detalleLargo"
          :label="detalleAbierto ? 'Ver menos' : 'Ver más'"
          text
          size="small"
          class="!px-0 !py-0.5"
          @click="detalleAbierto = !detalleAbierto"
        />
      </template>
      <BaseIaDocumento :documento="documento" :puede-gestionar="puedeGestionarIa" />
    </div>

    <div class="ml-auto flex items-center gap-1 shrink-0">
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
        <span v-else class="text-xs texto-secundario">Enlace inválido</span>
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
        v-if="puedeEditar"
        data-testid="editar"
        icon="pi pi-pencil"
        text
        rounded
        size="small"
        severity="secondary"
        :aria-label="`Editar ${documento.nombre}`"
        v-tooltip.top="'Editar'"
        @click="emit('editar', documento)"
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
