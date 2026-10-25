<script setup lang="ts">
import { MAX_TEXTO_LARGO } from '@/schemas/limites'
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
import { useAuthStore } from '@/stores/auth'
import { mostrarError } from '@/lib/errores'
import { toastAdvertencia, toastExito } from '@/lib/toast'
import { celebrar } from '@/lib/celebrar'
import { formatearFecha, formatearFechaHora, formatearHora } from '@/lib/fecha'
import { estadoAlRetirar, transicionesDisponibles } from '@/lib/fases'
import { etiquetaEstadoFase, type RolProyecto } from '@/types/domain'
import type { Fase, FaseHistorial } from '@/api/fases'
import type { ConfirmacionPreparar } from '@/lib/mpa'
import type { ResultadoGuardarPendientes } from '@/composables/useCambiosSinGuardar'
import type { BloqueosDeFirma } from '@/lib/cuestionario'

/**
 * Encabezado de estado que comparten TODAS las pantallas de contenido de fase
 * (GUIA_FRONTEND.md §1), con las **tres firmas** desde el 2026-09-30 (backend
 * V37, pedido de auditoría):
 *
 * - **Preparado** (elaborado): cualquier miembro, desde "Por iniciar" u
 *   "Observado". Quien lo marcó por error lo **retira de revisión**.
 * - **Revisado**: gerente, supervisor o socio, sobre lo preparado. Bloquea el
 *   contenido. Quien lo marcó por error **deshace la revisión**. El socio que
 *   revisa puede además aprobar: las dos firmas quedan a su nombre.
 * - **Aprobado**: el socio, sobre lo revisado. Terminal.
 * - **Observado**: revisores o socio, sobre lo preparado o lo revisado, con
 *   comentario obligatorio.
 *
 * Quien elaboró puede revisar (decisión del usuario): lo que lo hace visible es
 * que **cada firma se muestra con su nombre y su fecha**, acá y en el historial.
 * Revisar y aprobar piden confirmación diciendo que la firma queda a nombre de
 * quien la da; observar ya la tenía, en el diálogo del comentario.
 *
 * Los botones se dibujan arriba, en el encabezado, y además al pie de la
 * sub-fase (`destinoAcciones`); solo los que tienen sentido en el estado actual; los que el rol no permite aparecen
 * deshabilitados, para que se entienda qué sigue y quién lo hace.
 */
const props = defineProps<{
  fase: Fase
  rol: RolProyecto | null
  /**
   * Si llega, "Preparado" pide confirmación con este texto antes de hacer
   * nada. Lo usa la 5.2, donde preparar bloquea el MPA (`lib/mpa`).
   */
  confirmacionPreparar?: ConfirmacionPreparar | null
  /**
   * Guarda lo que haya quedado sin guardar en los formularios de la sub-fase
   * (`FaseView`). Si falla, no se prepara: al revisor le llegaría una versión
   * distinta de la que se ve en pantalla.
   */
  antesDePreparar?: () => Promise<ResultadoGuardarPendientes>
  /**
   * Selector donde dibujar una **segunda** copia de los botones de estado. `FaseView` la manda al pie de la sub-fase,
   * para no tener que volver arriba después de llenar y guardar (pedido de auditoría, 2026-09-30); la del encabezado
   * se queda, para no tener que bajar al pie (pedido de los clientes, el mismo día). Sin esto, solo la del encabezado.
   */
  destinoAcciones?: string
  /**
   * Por qué el contenido no deja dar una firma todavía (B4: las preguntas de la 3.1). Con un motivo, ese botón queda
   * deshabilitado y el motivo se dice debajo. El backend lo vuelve a comprobar (409 «Firma bloqueada»).
   */
  bloqueosFirma?: BloqueosDeFirma | null
}>()

const ubicacionesAcciones = computed(() =>
  props.destinoAcciones ? (['arriba', 'abajo'] as const) : (['arriba'] as const),
)

const confirm = useConfirm()
const auth = useAuthStore()
const permisos = usePermisos(toRef(props, 'rol'))
const { preparar, retirar, revisar, deshacerRevision, aprobar, observar } = useTransicionFase(
  () => props.fase.id,
)

const estado = computed(() => props.fase.estado)
const aprobada = computed(() => estado.value === 'APROBADO')
const revisada = computed(() => estado.value === 'REVISADO')
/** Administrador del sistema mirando una sub-fase de un proyecto que no es suyo. */
const soloLecturaPorAdministracion = computed(() => permisos.soloLecturaPorAdministracion.value)

// Cada botón: el estado lo ofrece (`transiciones`) y el rol lo permite (`permisos`).
const transiciones = computed(() => transicionesDisponibles(estado.value))
const puedePrepararAhora = computed(
  () => permisos.puedePreparar.value && transiciones.value.preparar && !props.bloqueosFirma?.preparar,
)
const puedeRetirarAhora = computed(() => permisos.puedePreparar.value && transiciones.value.retirar)
const puedeRevisarAhora = computed(
  () => permisos.puedeRevisar.value && transiciones.value.revisar && !props.bloqueosFirma?.revisar,
)
const puedeDeshacerRevisionAhora = computed(
  () => permisos.puedeRevisar.value && transiciones.value.deshacerRevision,
)
const puedeAprobarAhora = computed(
  () => permisos.puedeAprobar.value && transiciones.value.aprobar && !props.bloqueosFirma?.aprobar,
)

/** El motivo de la firma que sigue en el estado actual, si el contenido la bloquea. */
const motivoBloqueo = computed(() => {
  const b = props.bloqueosFirma
  if (!b || soloLecturaPorAdministracion.value) return null
  if (transiciones.value.preparar) return b.preparar
  if (transiciones.value.revisar) return b.revisar
  if (transiciones.value.aprobar) return b.aprobar
  return null
})
const puedeObservarAhora = computed(
  () => permisos.puedeObservar.value && transiciones.value.observar,
)

/** "Ana Pérez", o "ti" si no se sabe el nombre: para decir a nombre de quién queda la firma. */
const miNombre = computed(() => auth.usuario?.nombre ?? 'ti')

/** Las tres firmas, en el orden en que se dan, con quién y cuándo. */
const firmas = computed(() => [
  {
    clave: 'elaborado',
    etiqueta: 'Elaborado',
    nombre: props.fase.preparadoPorNombre,
    fecha: props.fase.preparadoEn,
  },
  {
    clave: 'revisado',
    etiqueta: 'Revisado',
    nombre: props.fase.revisadoPorNombre,
    fecha: props.fase.revisadoEn,
  },
  {
    clave: 'aprobado',
    etiqueta: 'Aprobado',
    nombre: props.fase.aprobadoPorNombre,
    fecha: props.fase.aprobadoEn,
  },
])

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
    acceptProps: { label: 'Preparado' },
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
        ? 'Se guardaron tus cambios y la fase quedó esperando la revisión.'
        : 'La fase quedó esperando la revisión.',
      'Preparada',
    )
  } catch (e) {
    mostrarError(e)
  } finally {
    preparando.value = false
  }
}

// --- Retirar de revisión ---------------------------------------------------

/**
 * Preparada no bloquea: el contenido se bloquea al revisar. Solo la 5.2 se bloquea al preparar (el MPA, `lib/mpa`).
 * En el piloto (2026-10-23), dos participantes prepararon y enseguida retiraron, como si preparar no dejara editar.
 */
const editablePreparada = computed(() => props.fase.codigo !== '5.2')

function onRetirar() {
  const destino = estadoAlRetirar(props.fase)
  const vuelve =
    destino === 'OBSERVADO' ? 'Vuelve a "Observada", con la observación a la vista,' : 'Vuelve a "En proceso"'
  confirm.require({
    header: 'Retirar de revisión',
    // Antes decía «y se puede seguir editando», como si preparada no se pudiera: sí se puede (2026-10-25).
    message: `${vuelve} y deja de esperar la revisión. Se avisará a los revisores.`,
    icon: 'pi pi-undo',
    acceptProps: { label: 'Retirar de revisión' },
    rejectProps: { label: 'Cancelar', text: true, severity: 'secondary' },
    accept: async () => {
      try {
        await retirar.mutateAsync()
        toastExito('Ya no espera la revisión.', 'Retirada de revisión')
      } catch (e) {
        // El caso típico es que un revisor la revisó u observó justo antes: el 409 lo explica.
        mostrarError(e)
      }
    },
  })
}

// --- Revisar / deshacer la revisión ---------------------------------------

function onRevisar() {
  confirm.require({
    header: 'Marcar como revisada',
    message:
      `La revisión queda registrada a tu nombre (${miNombre.value}). Desde ahora el contenido queda ` +
      `bloqueado hasta que ${permisos.puedeAprobar.value ? 'la apruebes tú u otro socio' : 'el socio la apruebe'}; ` +
      'si algo falta, en vez de revisar conviene observarla.',
    icon: 'pi pi-check-square',
    acceptProps: { label: 'Revisado' },
    rejectProps: { label: 'Cancelar', text: true, severity: 'secondary' },
    accept: async () => {
      try {
        await revisar.mutateAsync()
        toastExito(
          permisos.puedeAprobar.value
            ? 'Como eres socio, ya puedes aprobarla.'
            : 'La fase quedó esperando la aprobación del socio.',
          'Revisada',
        )
      } catch (e) {
        mostrarError(e)
      }
    },
  })
}

function onDeshacerRevision() {
  confirm.require({
    header: 'Deshacer la revisión',
    message:
      'Vuelve a "Preparado", sin tu firma de revisión, y se puede volver a editar. Se avisará al socio de que ya ' +
      'no espera su aprobación. Queda en el historial.',
    icon: 'pi pi-undo',
    acceptProps: { label: 'Deshacer la revisión' },
    rejectProps: { label: 'Cancelar', text: true, severity: 'secondary' },
    accept: async () => {
      try {
        await deshacerRevision.mutateAsync()
        toastExito('La fase volvió a esperar la revisión.', 'Revisión deshecha')
      } catch (e) {
        mostrarError(e)
      }
    },
  })
}

// --- Aprobar (socio) --------------------------------------------------------

function onAprobar() {
  confirm.require({
    header: 'Aprobar la fase',
    message:
      `La aprobación queda registrada a tu nombre (${miNombre.value}) y es definitiva: la sub-fase no se puede ` +
      'volver a editar ni desaprobar.',
    icon: 'pi pi-verified',
    acceptProps: { label: 'Aprobado', severity: 'success' },
    rejectProps: { label: 'Cancelar', text: true, severity: 'secondary' },
    accept: async () => {
      try {
        await aprobar.mutateAsync()
        toastExito('La fase quedó aprobada. Es un estado final.', 'Aprobada')
        void celebrar()
      } catch (e) {
        mostrarError(e)
      }
    },
  })
}

// --- Observar (comentario obligatorio) ------------------------------------

const dialogoObservar = ref(false)
const comentario = ref('')
const comentarioInvalido = computed(
  () => comentario.value.trim().length === 0 || comentario.value.trim().length > MAX_TEXTO_LARGO,
)

function abrirObservar() {
  comentario.value = ''
  dialogoObservar.value = true
}

async function confirmarObservar() {
  if (comentarioInvalido.value) return
  try {
    await observar.mutateAsync(comentario.value.trim())
    dialogoObservar.value = false
    toastExito('Se devolvió la fase a quien la elaboró.', 'Observada')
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

/** Una vuelta atrás que no es una observación: sin esta línea se leería como tal. */
function etiquetaVueltaAtras(h: FaseHistorial): string | null {
  if (!h.retirada) return null
  return h.estadoAnterior === 'REVISADO' ? 'Revisión deshecha' : 'Retirada de revisión'
}
</script>

<template>
  <!-- El filo de la tarjeta va en el color del estado (B2, assets/estilo-marca.css). -->
  <Card class="encabezado-fase" :class="`estado-${estado ?? 'POR_INICIAR'}`">
    <template #content>
      <AvisoSoloLectura v-if="soloLecturaPorAdministracion" contexto="fase" />
      <div class="flex flex-wrap items-start justify-between gap-4">
        <div>
          <p class="text-xs uppercase tracking-wide texto-secundario">
            Estado de la sub-fase
          </p>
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

        <!--
          Las tres firmas, con nombre y fecha: quién hizo cada cosa queda a la vista. Desde el 2026-10-02 van como pasos
          unidos por una línea: la firma dada lleva un visto y se pinta el tramo hasta ella, así se ve de un vistazo
          cuánto falta para cerrar la sub-fase; al aprobarse, las tres pasan a verde. Estilos en `estilo-marca.css`.
        -->
        <ol
          class="flex w-full sm:w-[34rem]"
          :class="{ 'firmas-aprobadas': aprobada }"
          data-testid="firmas"
        >
          <li
            v-for="(f, i) in firmas"
            :key="f.clave"
            class="relative flex min-w-0 flex-1 basis-0 flex-col items-center px-1 text-center text-xs"
            :class="{ 'firma-dada': f.nombre }"
            :data-testid="`firma-${f.clave}`"
          >
            <span v-if="i > 0" class="firma-linea" aria-hidden="true" />
            <span class="firma-punto" aria-hidden="true">
              <i v-if="f.nombre" class="pi pi-check" />
              <template v-else>{{ i + 1 }}</template>
            </span>
            <span class="mt-1.5 font-semibold uppercase tracking-wide texto-secundario">
              {{ f.etiqueta }}
            </span>
            <template v-if="f.nombre">
              <span class="mt-0.5 font-medium break-words text-surface-900 dark:text-surface-0">
                {{ f.nombre }}
              </span>
              <!-- Fecha y hora en dos renglones: en uno, el «p. m.» se partía. -->
              <span class="texto-secundario whitespace-nowrap">{{ formatearFecha(f.fecha) }}</span>
              <span class="texto-secundario whitespace-nowrap">{{ formatearHora(f.fecha) }}</span>
            </template>
            <span v-else class="mt-0.5 texto-secundario">Pendiente</span>
          </li>
        </ol>

        <!--
          Los botones de estado van **arriba y abajo** a la vez (pedido de los clientes, 2026-09-30): abajo, al terminar
          de llenar; arriba, para no tener que bajar hasta el pie cuando solo se viene a revisar o aprobar. Es el mismo
          bloque dos veces, no dos copias del template: la de arriba deja el Teleport desactivado y se dibuja acá, en el
          encabezado; la de abajo lo manda a `destinoAcciones` (el pie de FaseView). Sin destino, solo va la de arriba.
        -->
        <Teleport
          v-for="ubicacion in ubicacionesAcciones"
          :key="ubicacion"
          :to="destinoAcciones ?? 'body'"
          :disabled="ubicacion === 'arriba'"
          defer
        >
          <div
            v-if="!aprobada"
            class="flex flex-wrap items-center gap-2"
            :class="{ 'basis-full justify-end': ubicacion === 'arriba' }"
            data-testid="acciones-fase"
            :data-ubicacion="ubicacion"
          >
            <!-- Por iniciar / Observado -->
            <Button
              v-if="transiciones.preparar"
              label="Preparado"
              icon="pi pi-check"
              size="small"
              :disabled="!puedePrepararAhora"
              :loading="preparando"
              @click="onPreparar"
            />

            <!-- Preparado -->
            <template v-if="transiciones.revisar">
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
                label="Revisado"
                icon="pi pi-check-square"
                severity="info"
                size="small"
                :disabled="!puedeRevisarAhora"
                :loading="revisar.isPending.value"
                @click="onRevisar"
              />
            </template>

            <!-- Revisado -->
            <template v-if="transiciones.aprobar">
              <Button
                v-if="puedeDeshacerRevisionAhora"
                label="Deshacer la revisión"
                icon="pi pi-undo"
                severity="secondary"
                outlined
                size="small"
                :loading="deshacerRevision.isPending.value"
                @click="onDeshacerRevision"
              />
              <Button
                label="Aprobado"
                icon="pi pi-verified"
                severity="success"
                size="small"
                :disabled="!puedeAprobarAhora"
                :loading="aprobar.isPending.value"
                @click="onAprobar"
              />
            </template>

            <Button
              v-if="transiciones.observar"
              label="Observado"
              icon="pi pi-exclamation-circle"
              severity="warn"
              outlined
              size="small"
              :disabled="!puedeObservarAhora"
              @click="abrirObservar"
            />
          </div>
        </Teleport>
      </div>

      <Message
        v-if="motivoBloqueo"
        severity="warn"
        class="mt-4"
        :closable="false"
        icon="pi pi-lock"
        data-testid="bloqueo-firma"
      >
        {{ motivoBloqueo }}
      </Message>

      <Message v-if="aprobada" severity="success" class="mt-4" :closable="false">
        <!-- La hora termina en «a. m.»: con un punto detrás quedaba «a. m..». -->
        Aprobada por {{ fase.aprobadoPorNombre ?? 'el socio' }} el
        {{ formatearFechaHora(fase.aprobadoEn) }}: el contenido queda bloqueado, porque aprobar no
        tiene vuelta atrás.
      </Message>

      <Message v-else-if="revisada" severity="info" class="mt-4" :closable="false">
        Revisada por {{ fase.revisadoPorNombre ?? 'un revisor' }}: el contenido queda bloqueado
        mientras espera la aprobación del socio.
        <template v-if="puedeDeshacerRevisionAhora">
          Si la marcaste por error, puedes deshacer la revisión.
        </template>
      </Message>

      <Message
        v-else-if="estado === 'OBSERVADO' && fase.comentarioObservacion"
        severity="warn"
        class="mt-4"
        :closable="false"
      >
        <span class="font-medium">
          Observación{{ fase.observadoPorNombre ? ` de ${fase.observadoPorNombre}` : '' }}:
        </span>
        {{ fase.comentarioObservacion }}
      </Message>

      <Message
        v-else-if="estado === 'PREPARADO' && !permisos.puedeRevisar.value"
        severity="info"
        class="mt-4"
        :closable="false"
      >
        Esperando la revisión de un gerente, un supervisor o el socio.
        <template v-if="editablePreparada">Mientras tanto, puedes seguir editándola.</template>
        <template v-if="puedeRetirarAhora">
          Si la marcaste por error, puedes retirarla de revisión.
        </template>
      </Message>

      <!-- Quien puede revisar también la ve preparada: sin esto, retiraban para poder seguir editando (piloto). -->
      <Message
        v-else-if="estado === 'PREPARADO' && editablePreparada"
        severity="info"
        class="mt-4"
        :closable="false"
        data-testid="preparada-editable"
      >
        Preparada: puedes seguir editándola mientras nadie la revise; el contenido se bloquea al marcarla Revisado.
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
      El comentario es obligatorio: es lo que va a leer quien la elaboró para saber qué corregir. La
      observación queda registrada a tu nombre ({{ miNombre }}).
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
      :maxlength="MAX_TEXTO_LARGO"
      autofocus
      aria-describedby="ayudaObservacion"
      placeholder="Qué falta o qué hay que corregir…"
    />
    <template #footer>
      <Button label="Cancelar" text severity="secondary" @click="dialogoObservar = false" />
      <Button
        label="Observado"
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
    <p
      v-else-if="!historial.data.value?.length"
      class="text-sm texto-secundario"
    >
      Todavía no hay movimientos registrados.
    </p>
    <ul v-else class="flex flex-col gap-3">
      <li
        v-for="h in historial.data.value"
        :key="h.id"
        class="border-l-2 border-surface-200 dark:border-surface-700 pl-3"
      >
        <!-- Sin esta línea, retirar una sub-fase observada se leería como una observación del revisor. -->
        <p
          v-if="etiquetaVueltaAtras(h)"
          class="text-xs font-medium text-surface-700 dark:text-surface-200"
        >
          <i class="pi pi-undo text-xs mr-1" aria-hidden="true" />{{ etiquetaVueltaAtras(h) }}
        </p>
        <p class="text-sm">
          <span class="texto-secundario">{{
            etiquetaEstadoFase(h.estadoAnterior)
          }}</span>
          <i class="pi pi-arrow-right text-xs mx-2 texto-secundario" />
          <span class="font-medium">{{ etiquetaEstadoFase(h.estadoNuevo) }}</span>
        </p>
        <p v-if="h.comentario" class="text-sm text-surface-600 dark:text-surface-300 mt-0.5">
          {{ h.comentario }}
        </p>
        <p class="text-xs texto-secundario mt-0.5">
          <span v-if="h.usuarioNombre" class="font-medium" data-testid="historial-autor">{{
            h.usuarioNombre
          }}</span>
          <template v-if="h.usuarioNombre"> · </template>{{ formatearFechaHora(h.creadoEn) }}
        </p>
      </li>
    </ul>
  </Dialog>
</template>
