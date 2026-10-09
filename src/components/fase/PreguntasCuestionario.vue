<script setup lang="ts">
import { computed, nextTick, ref } from 'vue'
import Button from 'primevue/button'
import Dialog from 'primevue/dialog'
import Message from 'primevue/message'
import Tag from 'primevue/tag'
import Textarea from 'primevue/textarea'
import { useConfirm } from 'primevue/useconfirm'
import { useQueryClient } from '@tanstack/vue-query'
import {
  CLAVE_PREGUNTAS,
  useAprobarPregunta,
  useBorrarPregunta,
  useCrearPregunta,
  useEditarPregunta,
  useRechazarPregunta,
} from '@/composables/usePreguntasCuestionario'
import { resumirPreguntas, textoResumen } from '@/lib/cuestionario'
import { mostrarError } from '@/lib/errores'
import { formatearFecha, formatearFechaHora } from '@/lib/fecha'
import { inicialesDe } from '@/lib/notificaciones'
import { toastExito } from '@/lib/toast'
import { MAX_TEXTO_LARGO } from '@/schemas/limites'
import type { EstadoPregunta, PreguntaCuestionario } from '@/api/preguntasCuestionario'

/**
 * Las preguntas del cuestionario de control interno de un ciclo, en la 3.1 (B4 del Dr. Mendoza, backend V48).
 *
 * Cualquier miembro las escribe, edita y borra; gerente, supervisor o socio las aprueban o las rechazan con un motivo
 * (sin Sí / No / No aplica: se revisa la pregunta). Editar el texto de una ya revisada la devuelve a «Pendiente»: lo hace
 * el backend, y acá se avisa antes de guardar. Una rechazada muestra su motivo a quien la corrige.
 *
 * Con `ciclo: null`, son las preguntas **sin ciclo** (V58): su sección aparte, con lo mismo (escribir, editar, borrar,
 * revisar). El botón «Desde el banco» le pide al padre que abra el popup del banco con este destino.
 *
 * Va dentro del bloque de cada ciclo de `EvidenciasPorCiclo`, encima de los archivos, que se mantienen. La lista llega
 * del padre, que pide las de toda la sub-fase una sola vez.
 */
const props = defineProps<{
  faseId: number
  /** `null`: las preguntas sin ciclo (V58). */
  ciclo: { id: number; nombre: string } | null
  preguntas: PreguntaCuestionario[]
  /** Sub-fase revisada o aprobada, o administrador mirando: nada se escribe ni se revisa. */
  bloqueado?: boolean
  /** Gerente, supervisor o socio. */
  puedeRevisar?: boolean
}>()

const confirm = useConfirm()
const qc = useQueryClient()
const crear = useCrearPregunta(() => props.faseId)
const editar = useEditarPregunta(() => props.faseId)
const borrar = useBorrarPregunta(() => props.faseId)
const aprobar = useAprobarPregunta(() => props.faseId)
const rechazar = useRechazarPregunta(() => props.faseId)

const resumen = computed(() => textoResumen(resumirPreguntas(props.preguntas)))
const revisa = computed(() => props.puedeRevisar && !props.bloqueado)

const ESTADO: Record<EstadoPregunta, { texto: string; icono: string; severidad: string }> = {
  PENDIENTE: { texto: 'Pendiente', icono: 'pi pi-clock', severidad: 'secondary' },
  APROBADA: { texto: 'Aprobada', icono: 'pi pi-check-circle', severidad: 'success' },
  RECHAZADA: { texto: 'Rechazada', icono: 'pi pi-times-circle', severidad: 'danger' },
}

/**
 * La revisión queda a nombre de quien la dio, como las firmas de la sub-fase (pedido del autor, 2026-10-05: que se vea
 * bien quién aprobó y quién rechazó). `null` en una pendiente.
 */
function revision(p: PreguntaCuestionario) {
  if (p.estado === 'PENDIENTE' || !p.revisadoPorNombre) return null
  return {
    nombre: p.revisadoPorNombre,
    iniciales: inicialesDe(p.revisadoPorNombre),
    verbo: p.estado === 'APROBADA' ? 'Aprobada' : 'Rechazada',
    icono: p.estado === 'APROBADA' ? 'pi pi-verified' : 'pi pi-times-circle',
    cuando: formatearFechaHora(p.revisadoEn),
  }
}

/** Un 409 «Conflicto de edición» deja la lista vieja: se vuelve a pedir para tener las versiones de ahora. */
function fallo(e: unknown) {
  mostrarError(e)
  void qc.invalidateQueries({ queryKey: [...CLAVE_PREGUNTAS, props.faseId] })
}

// --- Agregar ---------------------------------------------------------------

const nueva = ref('')
/** El popup del banco de preguntas (V57). */
const emit = defineEmits<{ 'abrir-banco': [cicloId: number | null] }>()

/** Para los ids y los textos: el ciclo, o «sin ciclo». */
const clave = computed(() => props.ciclo?.id ?? 'sin-ciclo')
const deDonde = computed(() => (props.ciclo ? `de ${props.ciclo.nombre}` : 'sin ciclo'))

async function agregar() {
  const texto = nueva.value.trim()
  if (!texto || crear.isPending.value) return
  try {
    await crear.mutateAsync({ cicloId: props.ciclo?.id ?? null, texto })
    nueva.value = ''
  } catch (e) {
    fallo(e)
  }
}

// --- Editar ----------------------------------------------------------------

const enEdicion = ref<number | null>(null)
const textoEdicion = ref('')

async function abrirEdicion(p: PreguntaCuestionario) {
  enEdicion.value = p.id
  textoEdicion.value = p.texto
  await nextTick()
  document.getElementById(`editar-pregunta-${p.id}`)?.focus()
}

async function guardarEdicion(p: PreguntaCuestionario) {
  const texto = textoEdicion.value.trim()
  if (!texto) return
  try {
    await editar.mutateAsync({ id: p.id, texto, version: p.version })
    enEdicion.value = null
  } catch (e) {
    fallo(e)
  }
}

function confirmarBorrado(p: PreguntaCuestionario, numero: number) {
  confirm.require({
    header: 'Eliminar pregunta',
    message: `Se elimina la pregunta ${numero} ${props.ciclo ? `del ciclo «${props.ciclo.nombre}»` : 'sin ciclo'}${p.estado === 'PENDIENTE' ? '' : ', con su revisión'}.`,
    icon: 'pi pi-exclamation-triangle',
    acceptProps: { label: 'Eliminar', severity: 'danger' },
    rejectProps: { label: 'Cancelar', text: true, severity: 'secondary' },
    accept: async () => {
      try {
        await borrar.mutateAsync(p.id)
        toastExito('Pregunta eliminada.')
      } catch (e) {
        fallo(e)
      }
    },
  })
}

// --- Revisar ---------------------------------------------------------------

/** La última revisada, para que su sello «rebote» una vez: solo después de revisar, no al cargar la lista. */
const recienRevisada = ref<number | null>(null)

async function onAprobar(p: PreguntaCuestionario) {
  try {
    await aprobar.mutateAsync({ id: p.id, version: p.version })
    recienRevisada.value = p.id
  } catch (e) {
    fallo(e)
  }
}

const aRechazar = ref<PreguntaCuestionario | null>(null)
const motivo = ref('')
const errorMotivo = ref('')
const dialogoRechazo = computed({
  get: () => aRechazar.value !== null,
  set: (abierto) => {
    if (!abierto) aRechazar.value = null
  },
})

function abrirRechazo(p: PreguntaCuestionario) {
  aRechazar.value = p
  motivo.value = ''
  errorMotivo.value = ''
}

async function confirmarRechazo() {
  const p = aRechazar.value
  if (!p) return
  const texto = motivo.value.trim()
  if (!texto) {
    errorMotivo.value = 'Escribe por qué se rechaza la pregunta.'
    return
  }
  try {
    await rechazar.mutateAsync({ id: p.id, motivo: texto, version: p.version })
    recienRevisada.value = p.id
    aRechazar.value = null
  } catch (e) {
    fallo(e)
  }
}
</script>

<template>
  <section
    class="preguntas-ciclo flex flex-col gap-2"
    :aria-labelledby="`preguntas-${clave}`"
    data-testid="preguntas-ciclo"
  >
    <div class="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1">
      <h4
        :id="`preguntas-${clave}`"
        class="text-xs font-medium uppercase tracking-wide texto-secundario"
      >
        Preguntas del cuestionario
      </h4>
      <span v-if="resumen" class="text-xs texto-secundario" data-testid="resumen-preguntas">{{ resumen }}</span>
    </div>

    <ol v-if="preguntas.length" class="flex flex-col gap-2">
      <li
        v-for="(p, i) in preguntas"
        :key="p.id"
        class="pregunta"
        :class="[`pregunta-${p.estado}`, { 'pregunta-sello': recienRevisada === p.id }]"
        :data-testid="`pregunta-${p.id}`"
      >
        <span class="pregunta-numero" aria-hidden="true">{{ i + 1 }}</span>

        <div class="flex min-w-0 flex-1 flex-col gap-1">
          <template v-if="enEdicion === p.id">
            <label :for="`editar-pregunta-${p.id}`" class="sr-only">Texto de la pregunta {{ i + 1 }}</label>
            <Textarea
              :id="`editar-pregunta-${p.id}`"
              v-model="textoEdicion"
              rows="2"
              auto-resize
              fluid
              :maxlength="MAX_TEXTO_LARGO"
              @keydown.enter.ctrl.prevent="guardarEdicion(p)"
              @keydown.esc.prevent="enEdicion = null"
            />
            <p v-if="p.estado !== 'PENDIENTE'" class="text-xs texto-secundario">
              Si cambias el texto, la pregunta vuelve a revisión.
            </p>
            <div class="flex gap-2">
              <Button
                label="Guardar"
                icon="pi pi-check"
                size="small"
                :disabled="!textoEdicion.trim()"
                :loading="editar.isPending.value"
                @click="guardarEdicion(p)"
              />
              <Button label="Cancelar" size="small" text severity="secondary" @click="enEdicion = null" />
            </div>
          </template>

          <template v-else>
            <p class="pregunta-texto">{{ p.texto }}</p>
            <p v-if="p.bancoPreguntaId != null" class="text-xs texto-secundario" data-testid="del-banco">
              <i class="pi pi-list-check mr-1 text-[0.7rem]" aria-hidden="true" />Del banco de preguntas · agregada
              por {{ p.creadoPorNombre }} el {{ formatearFecha(p.creadoEn) }}
            </p>
            <p v-else class="text-xs texto-secundario">
              <i class="pi pi-pen-to-square mr-1 text-[0.7rem]" aria-hidden="true" />Escrita por
              {{ p.creadoPorNombre }} el {{ formatearFecha(p.creadoEn) }}
            </p>
            <div
              v-if="revision(p)"
              class="pregunta-revision"
              :class="`revision-${p.estado}`"
              data-testid="revision"
            >
              <span class="revision-avatar" aria-hidden="true">{{ revision(p)!.iniciales }}</span>
              <div class="flex min-w-0 flex-1 flex-col gap-0.5">
                <p class="revision-firma">
                  <i :class="revision(p)!.icono" aria-hidden="true" />
                  <span>
                    <span class="font-semibold">{{ revision(p)!.verbo }} por {{ revision(p)!.nombre }}</span>
                    <span class="revision-fecha"> · {{ revision(p)!.cuando }}</span>
                  </span>
                </p>
                <p v-if="p.estado === 'RECHAZADA' && p.motivoRechazo" class="revision-motivo" data-testid="motivo-rechazo">
                  <span class="font-semibold">Motivo:</span> {{ p.motivoRechazo }}
                </p>
              </div>
            </div>
            <p v-else class="text-xs texto-secundario">
              <i class="pi pi-hourglass mr-1 text-[0.7rem]" aria-hidden="true" />Espera la revisión de un gerente, un
              supervisor o el socio.
            </p>
          </template>
        </div>

        <div class="ml-auto flex max-w-full flex-wrap items-center justify-end gap-1">
          <!-- El estado va en palabras y con icono, no solo en color. -->
          <Tag :value="ESTADO[p.estado].texto" :icon="ESTADO[p.estado].icono" :severity="ESTADO[p.estado].severidad" />
          <!-- Los botones van juntos: en un ciclo angosto bajan en bloque debajo de la etiqueta, no de a uno. -->
          <div v-if="enEdicion !== p.id" class="flex items-center gap-1">
            <Button
              v-if="revisa && p.estado !== 'APROBADA'"
              icon="pi pi-check"
              text
              rounded
              size="small"
              severity="success"
              :aria-label="`Aprobar la pregunta ${i + 1} ${deDonde}`"
              v-tooltip.top="'Aprobar'"
              :loading="aprobar.isPending.value && aprobar.variables.value?.id === p.id"
              data-testid="aprobar-pregunta"
              @click="onAprobar(p)"
            />
            <Button
              v-if="revisa && p.estado !== 'RECHAZADA'"
              icon="pi pi-times"
              text
              rounded
              size="small"
              severity="danger"
              :aria-label="`Rechazar la pregunta ${i + 1} ${deDonde}`"
              v-tooltip.top="'Rechazar'"
              data-testid="rechazar-pregunta"
              @click="abrirRechazo(p)"
            />
            <Button
              v-if="!bloqueado"
              icon="pi pi-pencil"
              text
              rounded
              size="small"
              severity="secondary"
              :aria-label="`Editar la pregunta ${i + 1} ${deDonde}`"
              v-tooltip.top="'Editar'"
              data-testid="editar-pregunta"
              @click="abrirEdicion(p)"
            />
            <Button
              v-if="!bloqueado"
              icon="pi pi-trash"
              text
              rounded
              size="small"
              severity="danger"
              :aria-label="`Eliminar la pregunta ${i + 1} ${deDonde}`"
              v-tooltip.top="'Eliminar'"
              @click="confirmarBorrado(p, i + 1)"
            />
          </div>
        </div>
      </li>
    </ol>

    <p v-else class="text-sm texto-secundario">
      {{ ciclo ? 'Todavía no hay preguntas en este ciclo.' : 'Todavía no hay preguntas sin ciclo.' }}
    </p>

    <form v-if="!bloqueado" class="flex flex-col gap-2 @md:flex-row @md:items-start" @submit.prevent="agregar">
      <label :for="`nueva-pregunta-${clave}`" class="sr-only">
        {{ ciclo ? `Nueva pregunta para el ciclo ${ciclo.nombre}` : 'Nueva pregunta sin ciclo' }}
      </label>
      <Textarea
        :id="`nueva-pregunta-${clave}`"
        v-model="nueva"
        rows="1"
        auto-resize
        fluid
        :maxlength="MAX_TEXTO_LARGO"
        placeholder="Escribe una pregunta del cuestionario"
        data-testid="nueva-pregunta"
        @keydown.enter.ctrl.prevent="agregar"
      />
      <Button
        type="submit"
        label="Agregar pregunta"
        icon="pi pi-plus"
        size="small"
        outlined
        class="shrink-0"
        :disabled="!nueva.trim()"
        :loading="crear.isPending.value"
        data-testid="agregar-pregunta"
      />
      <!-- El banco de preguntas (V57): agregar sin escribir, desde un popup con este destino ya elegido. -->
      <Button
        type="button"
        label="Desde el banco"
        icon="pi pi-list-check"
        size="small"
        class="boton-banco shrink-0"
        :aria-label="`Desde el banco: agregar preguntas ${ciclo ? `al ciclo ${ciclo.nombre}` : 'sin ciclo'}`"
        data-testid="abrir-desde-banco"
        @click="emit('abrir-banco', ciclo?.id ?? null)"
      />
    </form>
  </section>

  <Dialog
    v-model:visible="dialogoRechazo"
    modal
    header="Rechazar pregunta"
    class="w-[min(30rem,92vw)]"
  >
    <form class="flex flex-col gap-3 pt-1" @submit.prevent="confirmarRechazo">
      <p v-if="aRechazar" class="pregunta-citada">{{ aRechazar.texto }}</p>
      <Message v-if="errorMotivo" severity="error" size="small" :closable="false">{{ errorMotivo }}</Message>
      <div class="flex flex-col gap-1.5">
        <label :for="`motivo-rechazo-${clave}`" class="text-sm font-medium">Motivo</label>
        <Textarea
          :id="`motivo-rechazo-${clave}`"
          v-model="motivo"
          rows="3"
          auto-resize
          fluid
          autofocus
          :maxlength="MAX_TEXTO_LARGO"
        />
        <p class="text-xs texto-secundario">Quien la escribió lo verá para corregirla.</p>
      </div>
    </form>
    <template #footer>
      <Button label="Cancelar" text severity="secondary" @click="aRechazar = null" />
      <Button
        label="Rechazar"
        icon="pi pi-times"
        severity="danger"
        :loading="rechazar.isPending.value"
        data-testid="confirmar-rechazo"
        @click="confirmarRechazo"
      />
    </template>
  </Dialog>
</template>
