<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { useRouter } from 'vue-router'
import Button from 'primevue/button'
import Dialog from 'primevue/dialog'
import InputText from 'primevue/inputtext'
import Message from 'primevue/message'
import { useBorrarProyecto } from '@/composables/useProyectos'
import { useAuthStore } from '@/stores/auth'
import { motivoBloqueoBorrarProyecto, resumenDeLoQueSeBorra } from '@/lib/proyectos'
import { mensajeError } from '@/lib/errores'
import { toastExito } from '@/lib/toast'
import type { FaseParaBorrado } from '@/lib/proyectos'

/**
 * Borrado de un proyecto (zona de peligro del detalle).
 *
 * Va abajo y separado del resto a propósito: es la única acción irreversible de
 * la pantalla y no debe convivir con los botones de uso diario.
 *
 * La confirmación pide **escribir el nombre del proyecto**, no un "¿Estás
 * seguro?". El borrado es físico y en cascada —fases, evidencias, historial y
 * equipo—, así que vale la fricción de obligar a leer qué se está borrando.
 */
const props = defineProps<{
  proyectoId: number
  nombre: string
  /** Índice de sub-fases ya cargado por la vista; `undefined` mientras carga. */
  fases: FaseParaBorrado[] | undefined
}>()

const router = useRouter()
const auth = useAuthStore()
const borrar = useBorrarProyecto()

const abierto = ref(false)
const confirmacion = ref('')
const errorServidor = ref<string | null>(null)

const bloqueo = computed(() => motivoBloqueoBorrarProyecto(auth.esAdministrador, props.fases))
const resumen = computed(() => resumenDeLoQueSeBorra(props.fases))

/** Comparación tolerante a espacios sobrantes, pero no al contenido. */
const nombreCoincide = computed(() => confirmacion.value.trim() === props.nombre.trim())

watch(abierto, (v) => {
  if (v) {
    confirmacion.value = ''
    errorServidor.value = null
  }
})

async function confirmar() {
  if (!nombreCoincide.value) return
  errorServidor.value = null
  try {
    await borrar.mutateAsync(props.proyectoId)
    abierto.value = false
    toastExito(`Se borró "${props.nombre}" y todo su contenido.`, 'Proyecto borrado')
    router.push({ name: 'proyectos' })
  } catch (e) {
    // Inline y no toast: el 409 de fases aprobadas explica una regla que
    // conviene leer con calma, con el diálogo todavía abierto.
    errorServidor.value = mensajeError(e)
  }
}
</script>

<template>
  <!-- Solo se muestra a quien puede borrar. Al resto no se le ofrece una acción
       que el servidor le va a rechazar. -->
  <section
    v-if="auth.esAdministrador"
    class="mt-6 rounded-lg border border-red-200 dark:border-red-900/50 p-4"
  >
    <div class="flex flex-wrap items-start justify-between gap-3">
      <div class="min-w-0">
        <h2 class="text-sm font-medium text-red-700 dark:text-red-400">Borrar este proyecto</h2>
        <p class="text-xs text-surface-600 dark:text-surface-400 mt-1">
          Elimina el proyecto y todo su contenido de forma permanente. No se puede deshacer.
        </p>
      </div>
      <Button
        label="Borrar proyecto"
        icon="pi pi-trash"
        severity="danger"
        outlined
        size="small"
        :disabled="!!bloqueo"
        v-tooltip.top="bloqueo ?? 'Borrar este proyecto'"
        @click="abierto = true"
      />
    </div>
    <Message v-if="bloqueo" severity="secondary" size="small" variant="simple" class="mt-2">
      <i class="pi pi-lock text-xs mr-1" />{{ bloqueo }}
    </Message>
  </section>

  <Dialog
    v-model:visible="abierto"
    modal
    header="Borrar proyecto"
    class="w-[min(32rem,92vw)]"
    :closable="!borrar.isPending.value"
  >
    <div class="flex flex-col gap-4">
      <Message v-if="errorServidor" severity="error" size="small">{{ errorServidor }}</Message>

      <div class="text-sm flex flex-col gap-2">
        <p>
          Vas a borrar <strong>{{ nombre }}</strong> de forma permanente, junto con sus 11
          sub-fases, los archivos subidos, el historial de aprobaciones y el equipo.
        </p>
        <p class="text-surface-600 dark:text-surface-400">{{ resumen }}</p>
        <p class="text-surface-600 dark:text-surface-400">No hay papelera: esto no se puede deshacer.</p>
      </div>

      <div class="flex flex-col gap-1.5">
        <label for="confirmarNombre" class="text-sm">
          Escribe <strong>{{ nombre }}</strong> para confirmar
        </label>
        <InputText
          id="confirmarNombre"
          v-model="confirmacion"
          fluid
          autocomplete="off"
          :invalid="confirmacion.length > 0 && !nombreCoincide"
        />
      </div>

      <div class="flex justify-end gap-2">
        <Button label="Cancelar" text :disabled="borrar.isPending.value" @click="abierto = false" />
        <Button
          label="Borrar definitivamente"
          severity="danger"
          :disabled="!nombreCoincide"
          :loading="borrar.isPending.value"
          @click="confirmar"
        />
      </div>
    </div>
  </Dialog>
</template>
