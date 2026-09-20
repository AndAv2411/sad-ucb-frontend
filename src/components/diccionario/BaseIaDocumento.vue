<script setup lang="ts">
import { computed } from 'vue'
import Button from 'primevue/button'
import Tag from 'primevue/tag'
import type { DocumentoDiccionario } from '@/api/diccionario'
import { useIncorporarAIa, useRetirarDeIa } from '@/composables/useDiccionario'
import { estadoIaVisible } from '@/lib/diccionario'
import { mostrarError } from '@/lib/errores'
import { toastExito } from '@/lib/toast'

/**
 * El lugar de un documento en la base de conocimiento de la IA y, para el
 * ADMINISTRADOR, las acciones para incorporarlo o retirarlo.
 *
 * La IA consulta solo lo que el ADMINISTRADOR incorpora acá: las mismas normas que
 * cualquiera puede abrir en el diccionario, así que lo que la IA cita se puede
 * comprobar. Quien no administra ve solo la marca de los documentos que la IA
 * consulta —dato útil para el estudiante—; los estados intermedios (indexando,
 * error) serían ruido para él.
 *
 * Incorporar tarda: el backend responde recién cuando el servicio de IA terminó
 * de indexar. Mientras tanto la tarjeta lo dice, y no hace falta quedarse
 * mirando: la indexación sigue en el servidor aunque se cambie de pantalla.
 */
const props = defineProps<{ documento: DocumentoDiccionario; puedeGestionar: boolean }>()

const incorporar = useIncorporarAIa()
const retirar = useRetirarDeIa()

const estado = computed(() => estadoIaVisible(props.documento))
const ocupado = computed(() => incorporar.isPending.value || retirar.isPending.value)

async function onIncorporar() {
  try {
    await incorporar.mutateAsync(props.documento.id)
    toastExito(`La IA ya puede consultar "${props.documento.nombre}".`)
  } catch (e) {
    mostrarError(e)
  }
}

async function onRetirar() {
  try {
    await retirar.mutateAsync(props.documento.id)
    toastExito(`"${props.documento.nombre}" salió de la base de la IA.`)
  } catch (e) {
    mostrarError(e)
  }
}
</script>

<template>
  <div
    v-if="puedeGestionar && documento.admiteIa"
    class="flex flex-wrap items-center gap-x-2 gap-y-1 mt-1.5"
  >
    <template v-if="incorporar.isPending.value">
      <Tag value="Indexando…" severity="info" icon="pi pi-spin pi-spinner" />
      <span class="text-xs text-surface-600 dark:text-surface-400">
        Puede tardar unos minutos.
      </span>
    </template>

    <template v-else-if="estado">
      <Tag :value="estado.etiqueta" :severity="estado.severidad" icon="pi pi-sparkles" />
      <span v-if="estado.detalle" class="text-xs text-surface-600 dark:text-surface-400">
        {{ estado.detalle }}
      </span>
      <!--
        INDEXANDO también ofrece reintentar: si llega así del servidor y no hay
        nada en curso en esta pestaña, la petición que lo indexaba se cortó y el
        estado quedó colgado.
      -->
      <Button
        v-if="documento.estadoIa !== 'INDEXADO'"
        label="Reintentar"
        icon="pi pi-refresh"
        size="small"
        text
        :disabled="ocupado"
        @click="onIncorporar"
      />
      <Button
        label="Quitar de la IA"
        size="small"
        text
        severity="secondary"
        :loading="retirar.isPending.value"
        :disabled="ocupado"
        @click="onRetirar"
      />
    </template>

    <Button
      v-else
      label="Usar en la IA"
      icon="pi pi-sparkles"
      size="small"
      text
      :disabled="ocupado"
      @click="onIncorporar"
    />
  </div>

  <div v-else-if="!puedeGestionar && documento.estadoIa === 'INDEXADO'" class="mt-1.5">
    <Tag value="Consultado por la IA" severity="secondary" icon="pi pi-sparkles" />
  </div>
</template>
