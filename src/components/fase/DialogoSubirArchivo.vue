<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import Button from 'primevue/button'
import Dialog from 'primevue/dialog'
import Textarea from 'primevue/textarea'
import { formatearBytes } from '@/lib/formato'
import { tipoDeArchivo } from '@/lib/archivos'
import IconoArchivo from '@/components/archivos/IconoArchivo.vue'
import { MAX_DESCRIPCION_EVIDENCIA } from '@/schemas/limites'

/**
 * Paso intermedio entre elegir un archivo y subirlo: muestra cuál se eligió y deja escribirle una
 * **descripción opcional** (pedido del usuario, 2026-09-22). Con solo el nombre, quien revisa no
 * sabe qué es "Documento1.pdf" sin descargarlo.
 *
 * Es el mismo diálogo en todas las sub-fases —`SubidaEvidencias` y `EvidenciasPorCiclo`— para que
 * subir un archivo se sienta igual en toda la aplicación. Lo abre el padre asignando `archivo`, y
 * se cierra poniéndolo en `null`; el padre hace la subida al recibir `subir`, porque es quien sabe
 * a qué contexto y a qué ciclo va.
 */
const archivo = defineModel<File | null>('archivo', { required: true })

const props = defineProps<{
  subiendo?: boolean
  /** Encabezado del diálogo; «Subir archivo» si no llega. */
  titulo?: string
  /** Con qué arranca la descripción. Una versión nueva arranca con la de la anterior (2026-09-30). */
  descripcionInicial?: string
  /** Una línea de contexto sobre el archivo, por ejemplo qué pasa con la versión anterior. */
  aviso?: string
}>()

const emit = defineEmits<{ subir: [descripcion: string] }>()

const descripcion = ref('')

// Cada archivo empieza con la descripción vacía: arrastrar la del anterior sería describir mal el nuevo.
// Salvo una versión nueva, que describe lo mismo y arranca con la de la versión anterior.
watch(archivo, (nuevo) => {
  if (nuevo) descripcion.value = props.descripcionInicial ?? ''
})

const visible = computed({
  get: () => archivo.value !== null,
  set: (v) => {
    if (!v) archivo.value = null
  },
})

const restantes = computed(() => MAX_DESCRIPCION_EVIDENCIA - descripcion.value.length)
/** «Documento PDF»: qué se va a subir, junto al tamaño. */
const tipo = computed(() => (archivo.value ? tipoDeArchivo(archivo.value.name, archivo.value.type).descripcion : ''))

function onSubir() {
  emit('subir', descripcion.value.trim())
}
</script>

<template>
  <Dialog
    v-model:visible="visible"
    modal
    :header="titulo ?? 'Subir archivo'"
    class="w-[min(30rem,92vw)]"
    :closable="!subiendo"
  >
    <form v-if="archivo" class="flex flex-col gap-4 pt-1" @submit.prevent="onSubir">
      <p v-if="aviso" class="text-sm text-surface-600 dark:text-surface-300" data-test="aviso">{{ aviso }}</p>
      <!-- El archivo elegido, con el ícono de su tipo (2026-10-02). -->
      <div class="archivo-elegido">
        <IconoArchivo :nombre="archivo.name" :mime="archivo.type" grande />
        <div class="min-w-0">
          <p class="font-semibold break-all text-surface-900 dark:text-surface-0" data-test="nombre-archivo">{{ archivo.name }}</p>
          <p class="text-xs texto-secundario">{{ tipo }} · {{ formatearBytes(archivo.size) }}</p>
        </div>
        <i class="pi pi-check-circle ml-auto text-lg text-green-700 dark:text-green-400" aria-hidden="true" />
      </div>

      <div class="flex flex-col gap-1.5">
        <label for="descripcionArchivo" class="etiqueta-campo">Descripción (opcional)</label>
        <Textarea
          id="descripcionArchivo"
          v-model="descripcion"
          rows="2"
          auto-resize
          fluid
          autofocus
          :maxlength="MAX_DESCRIPCION_EVIDENCIA"
          placeholder="Qué es este documento, por ejemplo: acta de la reunión de inicio con gerencia"
          aria-describedby="descripcionArchivoAyuda"
        />
        <p id="descripcionArchivoAyuda" class="text-xs texto-secundario">
          Se muestra junto al archivo en la lista.
          <span v-if="restantes < 100">Quedan {{ restantes }} caracteres.</span>
        </p>
      </div>
    </form>

    <template #footer>
      <Button
        label="Cancelar"
        text
        severity="secondary"
        :disabled="subiendo"
        data-test="cancelar"
        @click="archivo = null"
      />
      <Button
        label="Subir"
        icon="pi pi-upload"
        :loading="subiendo"
        data-test="subir"
        @click="onSubir"
      />
    </template>
  </Dialog>
</template>
