<script setup lang="ts">
import { computed, reactive, ref, watch } from 'vue'
import Button from 'primevue/button'
import Message from 'primevue/message'
import Textarea from 'primevue/textarea'
import type { CicloAuditoria } from '@/api/ciclos'
import { useGuardarEntendimiento } from '@/composables/useFlujogramas'
import { esConflictoDeEdicion, mostrarError } from '@/lib/errores'
import { toastExito } from '@/lib/toast'
import { MAX_TEXTO_LARGO, maximo } from '@/schemas/limites'

/**
 * El entendimiento de un ciclo en la 3.2 (backend V70, NIA 315; lote 1 de la revisión de AuditBrain del 2026-11-07):
 * la narrativa del proceso y la prueba de recorrido, junto al flujograma. Los dos son opcionales y no condicionan
 * ninguna firma. Si cambian, la revisión del flujograma del ciclo vuelve a pendiente (lo decide el servidor). Con la
 * sub-fase revisada o aprobada, o para quien no edita, se leen sin poder cambiarlos.
 */
const props = defineProps<{
  faseId: number
  ciclo: CicloAuditoria
  bloqueado?: boolean
}>()

const guardar = useGuardarEntendimiento(() => props.faseId)

const form = reactive({ narrativaProceso: '', pruebaRecorrido: '' })
const errores = ref<Record<string, string>>({})
const conflicto = ref(false)

const guardadoNarrativa = computed(() => props.ciclo.narrativaProceso ?? '')
const guardadoPrueba = computed(() => props.ciclo.pruebaRecorrido ?? '')

// Lo guardado manda cada vez que llega el ciclo (al cargar, al guardar o al recargar tras un conflicto).
watch(
  () => [props.ciclo.narrativaProceso, props.ciclo.pruebaRecorrido, props.ciclo.entendimientoVersion],
  () => {
    form.narrativaProceso = guardadoNarrativa.value
    form.pruebaRecorrido = guardadoPrueba.value
    conflicto.value = false
  },
  { immediate: true },
)

const hayCambios = computed(
  () =>
    form.narrativaProceso.trim() !== guardadoNarrativa.value.trim() ||
    form.pruebaRecorrido.trim() !== guardadoPrueba.value.trim(),
)
const vacio = computed(() => !guardadoNarrativa.value && !guardadoPrueba.value)

const CAMPOS = [
  {
    clave: 'narrativaProceso',
    etiqueta: 'Narrativa del proceso',
    ayuda: 'Cómo funciona el ciclo paso a paso, quién interviene y qué controles aplica.',
  },
  {
    clave: 'pruebaRecorrido',
    etiqueta: 'Prueba de recorrido',
    ayuda: 'El seguimiento de una transacción del ciclo de principio a fin para confirmar que el proceso funciona como se describe.',
  },
] as const

async function onGuardar() {
  errores.value = {}
  conflicto.value = false
  for (const c of CAMPOS) {
    if (form[c.clave].trim().length > MAX_TEXTO_LARGO) errores.value[c.clave] = maximo(MAX_TEXTO_LARGO)
  }
  if (Object.keys(errores.value).length) return
  try {
    await guardar.mutateAsync({
      cicloId: props.ciclo.id,
      body: {
        narrativaProceso: form.narrativaProceso.trim() || null,
        pruebaRecorrido: form.pruebaRecorrido.trim() || null,
        version: props.ciclo.entendimientoVersion ?? null,
      },
    })
    toastExito(`Se guardó el entendimiento de ${props.ciclo.nombre}.`)
  } catch (e) {
    if (esConflictoDeEdicion(e)) conflicto.value = true
    else mostrarError(e)
  }
}
</script>

<template>
  <section
    class="flex flex-col gap-3 rounded-lg border border-surface-200 p-3 dark:border-surface-700"
    :aria-label="`Entendimiento del ciclo ${ciclo.nombre}`"
    :data-testid="`entendimiento-${ciclo.id}`"
  >
    <h4 class="text-xs font-medium uppercase tracking-wide texto-secundario">Entendimiento del ciclo</h4>

    <p v-if="bloqueado && vacio" class="text-sm texto-secundario" data-testid="entendimiento-vacio">
      No se escribió la narrativa ni la prueba de recorrido de este ciclo.
    </p>
    <template v-else>
      <div v-for="c in CAMPOS" :key="c.clave" class="flex flex-col gap-1.5">
        <label :for="`${c.clave}-${ciclo.id}`" class="etiqueta-campo">{{ c.etiqueta }}</label>
        <Textarea
          :id="`${c.clave}-${ciclo.id}`"
          v-model="form[c.clave]"
          rows="3"
          auto-resize
          fluid
          :disabled="bloqueado"
          :invalid="!!errores[c.clave]"
        />
        <small v-if="!bloqueado" class="text-xs texto-secundario">{{ c.ayuda }}</small>
        <Message v-if="errores[c.clave]" severity="error" size="small" variant="simple">{{ errores[c.clave] }}</Message>
      </div>

      <Message v-if="conflicto" severity="warn" size="small" data-testid="conflicto-entendimiento">
        Otra persona cambió este entendimiento mientras lo editabas. Vuelve a cargar la página para ver su versión.
      </Message>

      <div v-if="!bloqueado" class="flex flex-wrap items-center justify-end gap-2">
        <span v-if="hayCambios" class="text-xs texto-secundario">Si cambias el texto, el flujograma vuelve a revisión.</span>
        <Button
          label="Guardar entendimiento"
          icon="pi pi-save"
          size="small"
          outlined
          :disabled="!hayCambios"
          :loading="guardar.isPending.value"
          :data-testid="`guardar-entendimiento-${ciclo.id}`"
          @click="onGuardar"
        />
      </div>
    </template>
  </section>
</template>
