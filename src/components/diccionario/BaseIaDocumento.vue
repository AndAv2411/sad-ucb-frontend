<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import Button from 'primevue/button'
import MultiSelect from 'primevue/multiselect'
import Tag from 'primevue/tag'
import type { DocumentoDiccionario } from '@/api/diccionario'
import { useCambiarUsosIa, useIncorporarAIa, useRetirarDeIa, useUsosIa } from '@/composables/useDiccionario'
import { estadoIaVisible, textoUsosIa } from '@/lib/diccionario'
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
 *
 * **En qué sugerencias se consulta** (V60, 2026-10-09): el ADMINISTRADOR puede limitar el documento a algunos usos
 * de la IA —la guía de ejemplos de asuntos clave, solo a la 5.1—. Sin elegir ninguno, la IA lo consulta en todas,
 * también en las que se agreguen. Se guarda al cerrar la lista, no con cada casilla (por eso sin «chips»: su ⓧ quita
 * un uso sin abrir la lista, y no se guardaría).
 */
const props = defineProps<{ documento: DocumentoDiccionario; puedeGestionar: boolean }>()

const incorporar = useIncorporarAIa()
const retirar = useRetirarDeIa()
const cambiarUsos = useCambiarUsosIa()
// Quien no administra solo necesita el catálogo para nombrar un límite, si lo hay.
const catalogo = useUsosIa(() => props.puedeGestionar || props.documento.usosIa.length > 0)
const opcionesUsos = computed(() => catalogo.data.value ?? [])
const limitadoA = computed(() => textoUsosIa(props.documento.usosIa, opcionesUsos.value))

const usosElegidos = ref<string[]>([...props.documento.usosIa])
watch(
  () => props.documento.usosIa,
  (usos) => (usosElegidos.value = [...usos]),
)

async function guardarUsos() {
  const antes = [...props.documento.usosIa].sort().join()
  if ([...usosElegidos.value].sort().join() === antes) return
  try {
    const guardado = await cambiarUsos.mutateAsync({ id: props.documento.id, usos: usosElegidos.value })
    const texto = textoUsosIa(guardado.usosIa, opcionesUsos.value)
    toastExito(texto ? `La IA consultará "${props.documento.nombre}" solo en: ${texto}.` : `La IA consultará "${props.documento.nombre}" en todas sus sugerencias.`)
  } catch (e) {
    usosElegidos.value = [...props.documento.usosIa]
    mostrarError(e)
  }
}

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
      <span class="text-xs texto-secundario">
        Puede tardar unos minutos.
      </span>
    </template>

    <template v-else-if="estado">
      <Tag :value="estado.etiqueta" :severity="estado.severidad" icon="pi pi-sparkles" />
      <span v-if="estado.detalle" class="text-xs texto-secundario">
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
      <div class="basis-full flex flex-col gap-1 mt-1" data-testid="usos-ia">
        <label :for="`usos-ia-${documento.id}`" class="text-xs font-medium">La IA lo consulta en</label>
        <MultiSelect
          v-model="usosElegidos"
          :input-id="`usos-ia-${documento.id}`"
          :options="opcionesUsos"
          option-label="etiqueta"
          option-value="codigo"
          placeholder="Todas las sugerencias"
          display="comma"
          :show-toggle-all="false"
          :loading="cambiarUsos.isPending.value"
          :disabled="ocupado || cambiarUsos.isPending.value"
          size="small"
          class="w-full sm:max-w-md"
          @hide="guardarUsos"
        />
        <span class="text-xs texto-secundario">Sin elegir ninguna, la IA lo consulta en todas, también en las que se agreguen.</span>
      </div>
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
    <Tag
      :value="limitadoA ? `Consultado por la IA en ${limitadoA}` : 'Consultado por la IA'"
      severity="secondary"
      icon="pi pi-sparkles"
      data-testid="consultado-por-la-ia"
    />
  </div>
</template>
