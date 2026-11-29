<script setup lang="ts">
import { computed, ref } from 'vue'
import Button from 'primevue/button'
import Dialog from 'primevue/dialog'
import Message from 'primevue/message'
import BaseIaDocumento from '@/components/diccionario/BaseIaDocumento.vue'
import { descargarDocumento, type DocumentoDiccionario } from '@/api/diccionario'
import { esEnlaceSeguro, proveedorDeVideo, urlIncrustable } from '@/lib/diccionario'
import { partirPorCoincidencia } from '@/lib/resaltado'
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
 *
 * Desde el 2026-10-02 es una **tarjeta** de la cuadrícula del diccionario: el
 * video lleva una portada con el botón de reproducir, lo buscado se resalta en
 * el nombre y las acciones van en un pie. La portada no se pide a YouTube a
 * propósito (es un degradado propio): igual que el reproductor sin cookies, nada
 * sale hacia el proveedor hasta que alguien le da play.
 */
const props = defineProps<{
  documento: DocumentoDiccionario
  puedeBorrar: boolean
  puedeEditar?: boolean
  puedeGestionarIa: boolean
  /** Lo que se está buscando, para resaltarlo en el nombre. */
  resaltar?: string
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

const proveedor = computed(() => (esVideo.value ? proveedorDeVideo(props.documento.url) : null))
const tramosNombre = computed(() => partirPorCoincidencia(props.documento.nombre, props.resaltar ?? ''))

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
  <li class="tarjeta-diccionario" :class="esVideo ? 'es-video' : 'es-documento'">
    <!-- Portada del video: un degradado propio con el botón de reproducir (nada se pide al proveedor). -->
    <button
      v-if="esVideo && incrustable"
      type="button"
      class="portada-video"
      :aria-label="`Ver el video ${documento.nombre}`"
      @click="reproduciendo = true"
    >
      <span class="portada-play" aria-hidden="true"><i class="pi pi-play" /></span>
      <span v-if="proveedor" class="portada-proveedor">{{ proveedor }}</span>
    </button>

    <div class="flex flex-1 flex-col gap-2 p-4">
      <div class="flex items-start gap-3">
        <!-- El tipo de entrada en un cuadro de color: azul el documento, violeta el video. -->
        <span class="icono-diccionario" aria-hidden="true">
          <i :class="esVideo ? 'pi pi-video' : 'pi pi-file'" />
        </span>
        <div class="min-w-0 flex-1">
          <p class="font-semibold leading-snug break-words text-surface-900 dark:text-surface-0">
            <!-- clave-por-posicion: los tramos son de solo lectura y se recalculan enteros con cada búsqueda. -->
            <template v-for="(t, i) in tramosNombre" :key="i">
              <mark v-if="t.coincide" class="resaltado">{{ t.texto }}</mark>
              <template v-else>{{ t.texto }}</template>
            </template>
          </p>
          <p class="mt-0.5 text-xs texto-secundario">
            {{ esVideo ? 'Video' : 'Documento' }} · {{ formatearFecha(documento.subidoEn) }}
          </p>
        </div>
      </div>

      <template v-if="documento.detalle">
        <p
          data-testid="detalle"
          class="text-sm text-surface-700 dark:text-surface-300 whitespace-pre-line break-words"
          :class="{ 'line-clamp-3': detalleLargo && !detalleAbierto }"
        >
          {{ documento.detalle }}
        </p>
        <Button
          v-if="detalleLargo"
          :label="detalleAbierto ? 'Ver menos' : 'Ver más'"
          text
          size="small"
          class="self-start !px-0 !py-0.5"
          @click="detalleAbierto = !detalleAbierto"
        />
      </template>
      <BaseIaDocumento :documento="documento" :puede-gestionar="puedeGestionarIa" />
    </div>

    <!-- Las acciones, en el pie: la principal a la izquierda y las de administración a la derecha. -->
    <div class="pie-diccionario">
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
          pestaña abierta acceso a `window.opener`. El `Button` se dibuja como el
          propio enlace (`as="a"`): antes iba un botón dentro de un `<a>`, dos
          elementos interactivos anidados (dos paradas de tabulación para una
          sola acción, y «enlace, botón» en el lector de pantalla).
        -->
        <Button
          v-else-if="enlaceExterno"
          as="a"
          :href="enlaceExterno"
          target="_blank"
          rel="noopener noreferrer"
          label="Abrir"
          icon="pi pi-external-link"
          size="small"
          outlined
        />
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

      <span class="flex-1" />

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
      <Button
        v-if="enlaceExterno"
        as="a"
        :href="enlaceExterno"
        target="_blank"
        rel="noopener noreferrer"
        label="Abrir en el sitio original"
        icon="pi pi-external-link"
        text
        size="small"
      />
    </template>
  </Dialog>
</template>
