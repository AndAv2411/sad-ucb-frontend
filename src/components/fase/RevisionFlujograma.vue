<script setup lang="ts">
import { computed, ref } from 'vue'
import Button from 'primevue/button'
import Dialog from 'primevue/dialog'
import Message from 'primevue/message'
import Tag from 'primevue/tag'
import Textarea from 'primevue/textarea'
import type { FlujogramaCiclo } from '@/api/flujogramas'
import { useRevisarFlujograma } from '@/composables/useFlujogramas'
import { ESTADO_FLUJOGRAMA } from '@/lib/flujogramas'
import { formatearFechaHora } from '@/lib/fecha'
import { inicialesDe } from '@/lib/notificaciones'
import { mostrarError } from '@/lib/errores'
import { toastExito } from '@/lib/toast'
import { MAX_TEXTO_LARGO } from '@/schemas/limites'

/**
 * La revisión del flujograma de un ciclo en la 3.2 (backend V63, pedido P8 de la presentación del 2026-10-13), como la
 * de las preguntas de la 3.1: el estado en palabras, quién lo revisó y, si se rechazó, por qué. Gerente, supervisor o
 * socio lo aprueban o lo rechazan con motivo; se manda qué archivos se tienen a la vista, y si cambiaron mientras tanto
 * el servidor responde 409 y la lista se vuelve a pedir.
 */
const props = defineProps<{
  faseId: number
  /** Con la versión del entendimiento que se tiene a la vista (V70): si cambió, el servidor responde 409. */
  ciclo: { id: number; nombre: string; entendimientoVersion?: string | null }
  /** Los flujogramas del ciclo que se ven en pantalla. */
  evidenciaIds: number[]
  /** Lo que dice el servidor del ciclo; sin cargar, nada. */
  revision: FlujogramaCiclo | undefined
  puedeRevisar?: boolean
  bloqueado?: boolean
}>()

const revisar = useRevisarFlujograma(() => props.faseId)
const revisa = computed(() => props.puedeRevisar && !props.bloqueado)
const estado = computed(() => props.revision?.estado ?? 'PENDIENTE')

/** A nombre de quien lo revisó, como las preguntas. `null` si está pendiente. */
const firma = computed(() => {
  const r = props.revision
  if (!r || r.estado === 'PENDIENTE' || !r.revisadoPorNombre) return null
  return {
    nombre: r.revisadoPorNombre,
    iniciales: inicialesDe(r.revisadoPorNombre),
    verbo: r.estado === 'APROBADO' ? 'Aprobado' : 'Rechazado',
    icono: r.estado === 'APROBADO' ? 'pi pi-verified' : 'pi pi-times-circle',
    cuando: formatearFechaHora(r.revisadoEn),
    clase: r.estado === 'APROBADO' ? 'revision-APROBADA' : 'revision-RECHAZADA',
  }
})

async function onAprobar() {
  try {
    await revisar.mutateAsync({
      cicloId: props.ciclo.id,
      evidenciaIds: props.evidenciaIds,
      entendimientoVersion: props.ciclo.entendimientoVersion ?? null,
    })
    toastExito(`Se aprobó el flujograma de ${props.ciclo.nombre}.`)
  } catch (e) {
    mostrarError(e)
  }
}

const rechazando = ref(false)
const motivo = ref('')
const errorMotivo = ref('')

function abrirRechazo() {
  motivo.value = ''
  errorMotivo.value = ''
  rechazando.value = true
}

async function confirmarRechazo() {
  const texto = motivo.value.trim()
  if (!texto) {
    errorMotivo.value = 'Escribe por qué se rechaza el flujograma.'
    return
  }
  try {
    await revisar.mutateAsync({
      cicloId: props.ciclo.id,
      evidenciaIds: props.evidenciaIds,
      motivo: texto,
      entendimientoVersion: props.ciclo.entendimientoVersion ?? null,
    })
    rechazando.value = false
  } catch (e) {
    mostrarError(e)
  }
}
</script>

<template>
  <div v-if="revision" class="revision-flujograma" :data-testid="`revision-flujograma-${ciclo.id}`">
    <div class="flex flex-wrap items-center justify-between gap-2">
      <Tag
        :value="ESTADO_FLUJOGRAMA[estado].texto"
        :icon="ESTADO_FLUJOGRAMA[estado].icono"
        :severity="ESTADO_FLUJOGRAMA[estado].severidad"
        data-testid="estado-flujograma"
      />
      <div v-if="revisa" class="flex flex-wrap items-center gap-1">
        <Button
          v-if="estado !== 'APROBADO'"
          label="Aprobar"
          icon="pi pi-check"
          size="small"
          outlined
          :aria-label="`Aprobar el flujograma de ${ciclo.nombre}`"
          :loading="revisar.isPending.value && revisar.variables.value?.motivo == null"
          data-testid="aprobar-flujograma"
          @click="onAprobar"
        />
        <Button
          v-if="estado !== 'RECHAZADO'"
          label="Rechazar"
          icon="pi pi-times"
          size="small"
          severity="danger"
          text
          :aria-label="`Rechazar el flujograma de ${ciclo.nombre}`"
          data-testid="rechazar-flujograma"
          @click="abrirRechazo"
        />
      </div>
    </div>

    <div v-if="firma" class="pregunta-revision" :class="firma.clase" data-testid="firma-flujograma">
      <span class="revision-avatar" aria-hidden="true">{{ firma.iniciales }}</span>
      <div class="flex min-w-0 flex-1 flex-col gap-0.5">
        <p class="revision-firma">
          <i :class="firma.icono" aria-hidden="true" />
          <span>
            <span class="font-semibold">{{ firma.verbo }} por {{ firma.nombre }}</span>
            <span class="revision-fecha"> · {{ firma.cuando }}</span>
          </span>
        </p>
        <p v-if="revision.estado === 'RECHAZADO' && revision.motivo" class="revision-motivo" data-testid="motivo-flujograma">
          <span class="font-semibold">Motivo:</span> {{ revision.motivo }}
        </p>
      </div>
    </div>
    <p v-else class="text-xs texto-secundario">
      <i class="pi pi-hourglass mr-1 text-[0.7rem]" aria-hidden="true" />Espera la revisión de un gerente, un supervisor o
      el socio. Subir otro archivo o una versión nueva lo vuelve a dejar pendiente.
    </p>
  </div>

  <Dialog v-model:visible="rechazando" modal :header="`Rechazar el flujograma de ${ciclo.nombre}`" class="w-[min(30rem,92vw)]">
    <form class="flex flex-col gap-3 pt-1" @submit.prevent="confirmarRechazo">
      <Message v-if="errorMotivo" severity="error" size="small" :closable="false">{{ errorMotivo }}</Message>
      <div class="flex flex-col gap-1.5">
        <label :for="`motivo-flujograma-${ciclo.id}`" class="text-sm font-medium">Motivo</label>
        <Textarea
          :id="`motivo-flujograma-${ciclo.id}`"
          v-model="motivo"
          rows="3"
          auto-resize
          fluid
          autofocus
          :maxlength="MAX_TEXTO_LARGO"
        />
        <p class="text-xs texto-secundario">Quien subió el flujograma lo verá para corregirlo.</p>
      </div>
    </form>
    <template #footer>
      <Button label="Cancelar" text severity="secondary" @click="rechazando = false" />
      <Button
        label="Rechazar"
        icon="pi pi-times"
        severity="danger"
        :loading="revisar.isPending.value"
        data-testid="confirmar-rechazo-flujograma"
        @click="confirmarRechazo"
      />
    </template>
  </Dialog>
</template>
