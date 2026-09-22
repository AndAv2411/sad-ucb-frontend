<script setup lang="ts">
import { computed, ref, toRef } from 'vue'
import Card from 'primevue/card'
import EsqueletoLista from '@/components/esqueleto/EsqueletoLista.vue'
import Button from 'primevue/button'
import Message from 'primevue/message'
import Dialog from 'primevue/dialog'
import Textarea from 'primevue/textarea'
import { useConfirm } from 'primevue/useconfirm'
import EstadoFaseTag from '@/components/EstadoFaseTag.vue'
import AvisoSoloLectura from '@/components/AvisoSoloLectura.vue'
import { useHistorialFase, useTransicionFase } from '@/composables/useFases'
import { usePermisos } from '@/composables/usePermisos'
import { mostrarError } from '@/lib/errores'
import { toastAdvertencia, toastExito } from '@/lib/toast'
import { formatearFechaHora } from '@/lib/fecha'
import { contenidoBloqueado, estadoAlRetirar, transicionesDisponibles } from '@/lib/fases'
import { etiquetaEstadoFase, type RolProyecto } from '@/types/domain'
import type { Fase } from '@/api/fases'
import type { ConfirmacionPreparar } from '@/lib/mpa'
import type { ResultadoGuardarPendientes } from '@/composables/useCambiosSinGuardar'

/**
 * Encabezado Preparado / Revisado que comparten TODAS las pantallas de
 * contenido de fase (GUIA_FRONTEND.md §1).
 *
 * Reglas que la UI tiene que respetar (el backend también las valida):
 * - Preparar: solo operativos, y solo desde "Por iniciar" u "Observado".
 * - Aprobar / observar: solo revisores, y solo sobre "En revisión".
 * - APROBADO es terminal: no hay desaprobar, y el contenido queda bloqueado.
 * - Retirar de revisión: solo operativos, y solo sobre "En revisión"
 *   (2026-09-22). Deshace un "Marcar preparada" por error sin depender de que
 *   un revisor la observe. Ocupa el lugar de "Marcar preparada", que en ese
 *   estado no se puede usar.
 */
const props = defineProps<{
  fase: Fase
  rol: RolProyecto | null
  /**
   * Si llega, "Marcar preparada" pide confirmación con este texto antes de
   * hacer nada. Lo usa la 5.2, donde preparar bloquea el MPA (`lib/mpa`).
   */
  confirmacionPreparar?: ConfirmacionPreparar | null
  /**
   * Guarda lo que haya quedado sin guardar en los formularios de la sub-fase
   * (`FaseView`). Si falla, no se prepara: al revisor le llegaría una versión
   * distinta de la que se ve en pantalla.
   */
  antesDePreparar?: () => Promise<ResultadoGuardarPendientes>
}>()

const confirm = useConfirm()
const permisos = usePermisos(toRef(props, 'rol'))
const { preparar, retirar, aprobar, observar } = useTransicionFase(() => props.fase.id)

const estado = computed(() => props.fase.estado)
const aprobada = computed(() => contenidoBloqueado(estado.value))
/** Administrador del sistema mirando una sub-fase de un proyecto que no es suyo. */
const soloLecturaPorAdministracion = computed(() => permisos.soloLecturaPorAdministracion.value)

// La transición tiene que estar habilitada por el estado Y por el rol.
const transiciones = computed(() => transicionesDisponibles(estado.value))
const puedePrepararAhora = computed(
  () => permisos.puedePreparar.value && transiciones.value.preparar,
)
const puedeRevisarAhora = computed(() => permisos.puedeRevisar.value && transiciones.value.aprobar)
// Mismo permiso que preparar: es quien preparó el que se equivoca, no el revisor.
const puedeRetirarAhora = computed(() => permisos.puedePreparar.value && transiciones.value.retirar)

function onPreparar() {
  const aviso = props.confirmacionPreparar
  if (!aviso) {
    void ejecutarPreparar()
    return
  }
  confirm.require({
    header: aviso.titulo,
    message: aviso.mensaje,
    icon: 'pi pi-lock',
    acceptProps: { label: 'Marcar preparada' },
    rejectProps: { label: 'Cancelar', text: true, severity: 'secondary' },
    accept: ejecutarPreparar,
  })
}

/** Cubre el guardado previo y la transición: el botón gira durante los dos. */
const preparando = ref(false)

async function ejecutarPreparar() {
  preparando.value = true
  try {
    const previo = props.antesDePreparar ? await props.antesDePreparar() : 'sin-cambios'
    if (previo === 'fallo') {
      // El motivo ya está a la vista en el formulario (campo marcado, aviso de
      // conflicto o toast de error): acá solo se explica por qué no se preparó.
      toastAdvertencia(
        'Había cambios sin guardar y no se pudieron guardar. Revisa el formulario y vuelve a intentarlo.',
        'No se marcó como preparada',
      )
      return
    }
    await preparar.mutateAsync()
    toastExito(
      previo === 'guardado'
        ? 'Se guardaron tus cambios y la fase quedó en revisión.'
        : 'La fase quedó en revisión.',
      'Preparada',
    )
  } catch (e) {
    mostrarError(e)
  } finally {
    preparando.value = false
  }
}

// --- Retirar de revisión ---------------------------------------------------

function onRetirar() {
  const destino = estadoAlRetirar(props.fase)
  const vuelve =
    destino === 'OBSERVADO'
      ? 'Vuelve a "Observada", con la observación del revisor a la vista,'
      : 'Vuelve a "Por iniciar"'
  confirm.require({
    header: 'Retirar de revisión',
    message: `${vuelve} y puedes seguir editándola. Se avisará a los revisores de que ya no está en revisión.`,
    icon: 'pi pi-undo',
    acceptProps: { label: 'Retirar de revisión' },
    rejectProps: { label: 'Cancelar', text: true, severity: 'secondary' },
    accept: async () => {
      try {
        await retirar.mutateAsync()
        toastExito('Puedes seguir editándola.', 'Retirada de revisión')
      } catch (e) {
        // El caso típico es que un revisor la aprobó u observó justo antes: el 409 lo explica.
        mostrarError(e)
      }
    },
  })
}

async function onAprobar() {
  try {
    await aprobar.mutateAsync()
    toastExito('La fase quedó aprobada. Es un estado final.', 'Aprobada')
  } catch (e) {
    mostrarError(e)
  }
}

// --- Observar (comentario obligatorio) ------------------------------------

const dialogoObservar = ref(false)
const comentario = ref('')
const comentarioInvalido = computed(() => comentario.value.trim().length === 0)

function abrirObservar() {
  comentario.value = ''
  dialogoObservar.value = true
}

async function confirmarObservar() {
  if (comentarioInvalido.value) return
  try {
    await observar.mutateAsync(comentario.value.trim())
    dialogoObservar.value = false
    toastExito('Se devolvió la fase al equipo operativo.', 'Observada')
  } catch (e) {
    mostrarError(e)
  }
}

// --- Historial (se pide solo al abrirlo) ----------------------------------

const dialogoHistorial = ref(false)
const historial = useHistorialFase(
  () => props.fase.id,
  () => dialogoHistorial.value,
)
</script>

<template>
  <Card>
    <template #content>
      <AvisoSoloLectura v-if="soloLecturaPorAdministracion" contexto="fase" />
      <div class="flex flex-wrap items-center justify-between gap-3">
        <div class="flex items-center gap-3">
          <div>
            <p class="text-xs uppercase tracking-wide text-surface-600 dark:text-surface-400">Estado de la sub-fase</p>
            <div class="mt-1 flex items-center gap-2">
              <!-- Acá el cambio de estado **es** la noticia: se resalta un
                   instante para que se vea, porque el toast sale lejos de este
                   punto y llega en otro momento que el propio cambio. -->
              <EstadoFaseTag :estado="estado" destacar-cambios />
              <Button
                text
                size="small"
                severity="secondary"
                label="Ver historial"
                icon="pi pi-history"
                @click="dialogoHistorial = true"
              />
            </div>
          </div>
        </div>

        <div class="flex flex-wrap items-center gap-2">
          <Button
            v-if="puedeRetirarAhora"
            label="Retirar de revisión"
            icon="pi pi-undo"
            severity="secondary"
            outlined
            size="small"
            :loading="retirar.isPending.value"
            @click="onRetirar"
          />
          <Button
            v-else-if="!aprobada"
            label="Marcar preparada"
            icon="pi pi-check"
            size="small"
            :disabled="!puedePrepararAhora"
            :loading="preparando"
            @click="onPreparar"
          />
          <Button
            v-if="!aprobada"
            label="Aprobar"
            icon="pi pi-verified"
            severity="success"
            size="small"
            :disabled="!puedeRevisarAhora"
            :loading="aprobar.isPending.value"
            @click="onAprobar"
          />
          <Button
            v-if="!aprobada"
            label="Observar"
            icon="pi pi-exclamation-circle"
            severity="warn"
            outlined
            size="small"
            :disabled="!puedeRevisarAhora"
            @click="abrirObservar"
          />
        </div>
      </div>

      <Message v-if="aprobada" severity="success" class="mt-4" :closable="false">
        Aprobada el {{ formatearFechaHora(fase.revisadoEn) }} — el contenido queda bloqueado:
        aprobar es una acción sin vuelta atrás.
      </Message>

      <Message
        v-else-if="estado === 'OBSERVADO' && fase.comentarioObservacion"
        severity="warn"
        class="mt-4"
        :closable="false"
      >
        <span class="font-medium">Observación del revisor:</span>
        {{ fase.comentarioObservacion }}
      </Message>

      <Message
        v-else-if="estado === 'PREPARADO' && !permisos.puedeRevisar.value"
        severity="info"
        class="mt-4"
        :closable="false"
      >
        En revisión. Solo un revisor (gerente o supervisor) puede aprobarla u observarla.
        <template v-if="puedeRetirarAhora">
          Si la marcaste por error, puedes retirarla de revisión.
        </template>
      </Message>
    </template>
  </Card>

  <Dialog
    v-model:visible="dialogoObservar"
    modal
    header="Observar la fase"
    class="w-full max-w-lg mx-4"
  >
    <p id="ayudaObservacion" class="text-sm text-surface-600 dark:text-surface-300 mb-3">
      El comentario es obligatorio: es lo que el equipo operativo va a leer para saber qué corregir.
    </p>
    <!--
      Etiqueta de verdad, no solo `placeholder`: el placeholder desaparece al
      escribir y un lector de pantalla no lo anuncia como nombre del campo. Era
      el único campo del sistema sin etiqueta, y encima uno obligatorio.
      `aria-describedby` engancha además la frase de arriba, que explica para
      qué sirve.
    -->
    <label for="comentarioObservacion" class="sr-only">Comentario de la observación</label>
    <Textarea
      id="comentarioObservacion"
      v-model="comentario"
      rows="4"
      fluid
      autofocus
      aria-describedby="ayudaObservacion"
      placeholder="Qué falta o qué hay que corregir…"
    />
    <template #footer>
      <Button label="Cancelar" text severity="secondary" @click="dialogoObservar = false" />
      <Button
        label="Observar"
        severity="warn"
        :disabled="comentarioInvalido"
        :loading="observar.isPending.value"
        @click="confirmarObservar"
      />
    </template>
  </Dialog>

  <Dialog
    v-model:visible="dialogoHistorial"
    modal
    header="Historial de la fase"
    class="w-full max-w-lg mx-4"
  >
    <EsqueletoLista v-if="historial.isPending.value" :filas="3" :con-avatar="false" />
    <p v-else-if="!historial.data.value?.length" class="text-sm text-surface-600 dark:text-surface-400">
      Todavía no hay movimientos registrados.
    </p>
    <ul v-else class="flex flex-col gap-3">
      <li
        v-for="h in historial.data.value"
        :key="h.id"
        class="border-l-2 border-surface-200 dark:border-surface-700 pl-3"
      >
        <!-- Sin esta línea, retirar una sub-fase observada se leería como una observación del revisor. -->
        <p v-if="h.retirada" class="text-xs font-medium text-surface-700 dark:text-surface-200">
          <i class="pi pi-undo text-xs mr-1" aria-hidden="true" />Retirada de revisión
        </p>
        <p class="text-sm">
          <span class="text-surface-600 dark:text-surface-400">{{ etiquetaEstadoFase(h.estadoAnterior) }}</span>
          <i class="pi pi-arrow-right text-xs mx-2 text-surface-600 dark:text-surface-400" />
          <span class="font-medium">{{ etiquetaEstadoFase(h.estadoNuevo) }}</span>
        </p>
        <p v-if="h.comentario" class="text-sm text-surface-600 dark:text-surface-300 mt-0.5">
          {{ h.comentario }}
        </p>
        <p class="text-xs text-surface-600 dark:text-surface-400 mt-0.5">{{ formatearFechaHora(h.creadoEn) }}</p>
      </li>
    </ul>
  </Dialog>
</template>
