<script setup lang="ts">
import { computed, reactive, ref, toRef, watch } from 'vue'
import Card from 'primevue/card'
import EsqueletoLista from '@/components/esqueleto/EsqueletoLista.vue'
import Button from 'primevue/button'
import Dialog from 'primevue/dialog'
import Textarea from 'primevue/textarea'
import Select from 'primevue/select'
import Checkbox from 'primevue/checkbox'
import Message from 'primevue/message'
import Tag from 'primevue/tag'
import { useConfirm } from 'primevue/useconfirm'
import {
  useHallazgos,
  useCrearHallazgo,
  useActualizarHallazgo,
  useBorrarHallazgo,
  useRevisarHallazgo,
} from '@/composables/useHallazgos'
import { useMiembros } from '@/composables/useProyectos'
import { CAMPOS_HALLAZGO, hallazgoSchema, type HallazgoForm } from '@/schemas/hallazgo'
import { mensajeError, mostrarError } from '@/lib/errores'
import { toastExito } from '@/lib/toast'
import { formatearFechaHora } from '@/lib/fecha'
import type { Hallazgo, ImpactoHallazgo } from '@/api/hallazgos'
import {
  completitudDe,
  ESTADO_HALLAZGO,
  IMPACTO_HALLAZGO,
  numerosDeHallazgo,
  OPCIONES_IMPACTO,
  resumenRevision,
  titularDe,
} from '@/lib/hallazgos'
import { MAX_TEXTO_LARGO } from '@/schemas/limites'
import { inicialesDe } from '@/lib/notificaciones'
import ErrorDeCarga from '@/components/ErrorDeCarga.vue'
import ArchivosHallazgo from '@/components/proyecto/ArchivosHallazgo.vue'
import EstadoVacio from '@/components/EstadoVacio.vue'

/**
 * Hallazgos del proyecto (botón "Nuevo Hallazgo" de la Figura 17).
 *
 * Cuelgan del **proyecto**, no de una sub-fase: un hallazgo puede salir de
 * cualquier momento de la planificación y no tiene sentido esconderlo dentro de
 * una pantalla en particular.
 *
 * Cualquier miembro crea, edita y borra **cualquier** hallazgo, no solo los
 * propios — es así en el backend y se refleja tal cual acá, mostrando quién lo
 * escribió para que la autoría quede a la vista aunque no restrinja nada.
 *
 * Se listan como bloques y no en una tabla porque son cinco campos de texto
 * largo: en columnas no se leería ninguno.
 *
 * Desde V64 (P5 de la presentación del 2026-10-13) gerente, supervisor o socio los aceptan o los rechazan con motivo,
 * como las preguntas de la 3.1. Un rechazado queda como registro: se ve con su motivo, sin editar ni borrar.
 */
const props = defineProps<{ proyectoId: number; puedeEditar: boolean; puedeRevisar?: boolean }>()

const confirm = useConfirm()

const query = useHallazgos(() => props.proyectoId)
const crear = useCrearHallazgo(() => props.proyectoId)
const actualizar = useActualizarHallazgo(() => props.proyectoId)
const borrar = useBorrarHallazgo(() => props.proyectoId)
const revisar = useRevisarHallazgo(() => props.proyectoId)

const { data: miembros } = useMiembros(toRef(props, 'proyectoId'))
function nombreDe(usuarioId: number): string {
  return miembros.value?.find((m) => m.usuarioId === usuarioId)?.nombre ?? `Usuario #${usuarioId}`
}

const filas = computed(() => query.data.value ?? [])
/** «Hallazgo N° 2»: por orden de creación, estable aunque se borre o edite otro. */
const numeros = computed(() => numerosDeHallazgo(filas.value))
const resumen = computed(() => resumenRevision(filas.value))

/** El ícono de cada atributo, el mismo en todas las fichas. */
const ICONOS_ATRIBUTO: Record<keyof HallazgoForm, string> = {
  condicion: 'pi pi-eye',
  criterio: 'pi pi-book',
  causa: 'pi pi-question-circle',
  efecto: 'pi pi-bolt',
  recomendacion: 'pi pi-lightbulb',
}
const guardando = computed(() => crear.isPending.value || actualizar.isPending.value)

/** Campos con contenido de un hallazgo: los vacíos no se dibujan. */
function camposLlenos(hallazgo: Hallazgo) {
  return CAMPOS_HALLAZGO.filter((c) => hallazgo[c.clave])
}

// --- Diálogo de alta / edición ---------------------------------------------

const abierto = ref(false)
/** `null` = alta; con un hallazgo, edición. */
const enEdicion = ref<Hallazgo | null>(null)
const errores = ref<Record<string, string>>({})
const errorServidor = ref('')

const form = reactive<Record<keyof HallazgoForm, string>>({
  condicion: '',
  criterio: '',
  causa: '',
  efecto: '',
  recomendacion: '',
})
/** V67: opcionales; cambiarlos en uno aceptado lo vuelve a pendiente, como el texto. */
const impacto = ref<ImpactoHallazgo | null>(null)
const debilidadControlInterno = ref(false)

watch(abierto, (v) => {
  if (!v) return
  const h = enEdicion.value
  errores.value = {}
  errorServidor.value = ''
  for (const campo of CAMPOS_HALLAZGO) form[campo.clave] = h?.[campo.clave] ?? ''
  impacto.value = h?.impacto ?? null
  debilidadControlInterno.value = h?.debilidadControlInterno ?? false
})

function abrirAlta() {
  enEdicion.value = null
  abierto.value = true
}

function abrirEdicion(hallazgo: Hallazgo) {
  enEdicion.value = hallazgo
  abierto.value = true
}

async function guardar() {
  errores.value = {}
  errorServidor.value = ''

  const r = hallazgoSchema.safeParse({ ...form })
  if (!r.success) {
    for (const issue of r.error.issues) errores.value[String(issue.path[0])] = issue.message
    return
  }

  const body = { ...r.data, impacto: impacto.value, debilidadControlInterno: debilidadControlInterno.value }
  try {
    if (enEdicion.value)
      await actualizar.mutateAsync({ id: enEdicion.value.id, body: { ...body, version: enEdicion.value.version } })
    else await crear.mutateAsync(body)
    abierto.value = false
    toastExito(enEdicion.value ? 'Se guardó el hallazgo.' : 'Se agregó el hallazgo.', 'Hallazgos')
  } catch (e) {
    errorServidor.value = mensajeError(e)
  }
}

function confirmarBorrado(hallazgo: Hallazgo) {
  const resumen = (hallazgo.condicion ?? hallazgo.criterio ?? 'este hallazgo').slice(0, 80)
  confirm.require({
    header: 'Eliminar hallazgo',
    message: `¿Eliminar "${resumen}"? No se puede deshacer.`,
    icon: 'pi pi-exclamation-triangle',
    acceptProps: { label: 'Eliminar', severity: 'danger' },
    rejectProps: { label: 'Cancelar', text: true, severity: 'secondary' },
    accept: async () => {
      try {
        await borrar.mutateAsync(hallazgo.id)
        toastExito('Hallazgo eliminado.')
      } catch (e) {
        mostrarError(e)
      }
    },
  })
}

const claseLabel = 'etiqueta-campo'

// --- Revisión (V64, P5) ------------------------------------------------------

/** A nombre de quien lo revisó, como las preguntas. `null` si está pendiente. */
function firma(h: Hallazgo) {
  if (h.estado === 'PENDIENTE' || !h.revisadoPorNombre) return null
  return {
    nombre: h.revisadoPorNombre,
    iniciales: inicialesDe(h.revisadoPorNombre),
    verbo: h.estado === 'ACEPTADO' ? 'Aceptado' : 'Rechazado',
    icono: h.estado === 'ACEPTADO' ? 'pi pi-verified' : 'pi pi-times-circle',
    cuando: formatearFechaHora(h.revisadoEn),
    clase: h.estado === 'ACEPTADO' ? 'revision-APROBADA' : 'revision-RECHAZADA',
  }
}

async function onAceptar(h: Hallazgo) {
  try {
    await revisar.mutateAsync({ id: h.id, version: h.version })
    toastExito(`Se aceptó el hallazgo N° ${numeros.value.get(h.id)}.`, 'Hallazgos')
  } catch (e) {
    mostrarError(e)
  }
}

const aRechazar = ref<Hallazgo | null>(null)
const motivo = ref('')
const errorMotivo = ref('')
const dialogoRechazo = computed({
  get: () => aRechazar.value !== null,
  set: (abierto) => {
    if (!abierto) aRechazar.value = null
  },
})

function abrirRechazo(h: Hallazgo) {
  aRechazar.value = h
  motivo.value = ''
  errorMotivo.value = ''
}

async function confirmarRechazo() {
  const h = aRechazar.value
  if (!h) return
  const texto = motivo.value.trim()
  if (!texto) {
    errorMotivo.value = 'Escribe por qué se rechaza el hallazgo.'
    return
  }
  try {
    await revisar.mutateAsync({ id: h.id, version: h.version, motivo: texto })
    aRechazar.value = null
  } catch (e) {
    mostrarError(e)
  }
}
</script>

<template>
  <Card>
    <template #title>
      <div class="flex flex-wrap items-center justify-between gap-2">
        <span>
          <i class="titulo-icono pi pi-flag" aria-hidden="true" />Hallazgos
          <span
            v-if="filas.length"
            class="ml-1 rounded-full bg-surface-100 px-2 align-middle text-sm font-semibold tabular-nums text-surface-700 dark:bg-surface-800 dark:text-surface-200"
          >
            {{ filas.length }}
          </span>
        </span>
        <Button
          v-if="puedeEditar"
          label="Nuevo hallazgo"
          icon="pi pi-plus"
          size="small"
          @click="abrirAlta"
        />
      </div>
    </template>

    <template #content>
      <EsqueletoLista v-if="query.isPending.value" :filas="2" :con-avatar="false" />

      <ErrorDeCarga v-else-if="query.isError.value" :consulta="query" />

      <EstadoVacio
        v-else-if="!filas.length"
        icono="pi pi-flag"
        titulo="Todavía no se registró ningún hallazgo"
        detalle="Se anotan acá las situaciones observadas durante la planificación, con su criterio, causa, efecto y recomendación."
        compacto
      />

      <!--
        Cada hallazgo como una ficha (2026-10-02, pedido del autor): número y titular arriba, cuántos de los cinco
        atributos tiene, y los atributos en pares —lo que es frente a lo que debería ser, la causa frente al efecto—,
        con la recomendación destacada al final. Los vacíos no se dibujan; la barrita dice cuáles faltan.
      -->
      <p v-if="filas.length && resumen" class="mb-3 text-sm texto-secundario" data-testid="resumen-revision">
        {{ resumen }}
      </p>
      <ul v-if="!query.isPending.value && !query.isError.value && filas.length" class="flex flex-col gap-4 mt-1">
        <li v-for="hallazgo in filas" :key="hallazgo.id" class="ficha-hallazgo" data-testid="hallazgo">
          <div class="flex items-start gap-3">
            <span class="numero-hallazgo" aria-hidden="true">{{ numeros.get(hallazgo.id) }}</span>
            <div class="min-w-0 flex-1">
              <p class="text-xs font-semibold uppercase tracking-wide texto-secundario">
                Hallazgo N° {{ numeros.get(hallazgo.id) }}
              </p>
              <p class="mt-0.5 font-bold leading-snug break-words text-surface-900 dark:text-surface-0">
                {{ titularDe(hallazgo) }}
              </p>
            </div>
            <!-- Un rechazado queda como registro (V64): sin editar ni borrar. -->
            <div v-if="puedeEditar && hallazgo.estado !== 'RECHAZADO'" class="flex items-center gap-1 shrink-0 -mt-1 -mr-1.5">
              <Button
                icon="pi pi-pencil"
                text
                rounded
                size="small"
                aria-label="Editar hallazgo"
                v-tooltip.top="'Editar'"
                @click="abrirEdicion(hallazgo)"
              />
              <Button
                icon="pi pi-trash"
                text
                rounded
                size="small"
                severity="danger"
                aria-label="Eliminar hallazgo"
                v-tooltip.top="'Eliminar'"
                @click="confirmarBorrado(hallazgo)"
              />
            </div>
          </div>

          <!-- Cuántos de los cinco atributos tiene: un segmento por atributo, en su color. -->
          <div class="mt-3 flex flex-wrap items-center gap-x-3 gap-y-1.5">
            <div
              class="flex gap-1"
              role="img"
              :aria-label="`${completitudDe(hallazgo).llenos} de 5 atributos completos`"
            >
              <span
                v-for="campo in CAMPOS_HALLAZGO"
                :key="campo.clave"
                class="segmento-hallazgo"
                :class="[`atributo-${campo.clave}`, { lleno: !!hallazgo[campo.clave]?.trim() }]"
              />
            </div>
            <span class="text-xs texto-secundario" data-testid="completitud">
              {{ completitudDe(hallazgo).llenos }} de 5 atributos
              <template v-if="completitudDe(hallazgo).faltan.length">
                · falta {{ completitudDe(hallazgo).faltan.join(', ').toLocaleLowerCase('es') }}
              </template>
            </span>
            <!-- V67: el impacto y si es una debilidad de control interno, solo si se indicaron. -->
            <Tag
              v-if="hallazgo.impacto"
              :value="IMPACTO_HALLAZGO[hallazgo.impacto].texto"
              :severity="IMPACTO_HALLAZGO[hallazgo.impacto].severidad"
              data-testid="impacto-hallazgo"
            />
            <Tag
              v-if="hallazgo.debilidadControlInterno"
              value="Debilidad de control interno"
              icon="pi pi-shield"
              severity="secondary"
              data-testid="debilidad-hallazgo"
            />
          </div>

          <dl class="mt-4 grid gap-3 md:grid-cols-2">
            <div
              v-for="campo in camposLlenos(hallazgo)"
              :key="campo.clave"
              class="atributo-hallazgo"
              :class="[`atributo-${campo.clave}`, { 'md:col-span-2': campo.clave === 'recomendacion' }]"
            >
              <dt class="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wide">
                <i :class="ICONOS_ATRIBUTO[campo.clave]" aria-hidden="true" />{{ campo.etiqueta }}
              </dt>
              <dd class="mt-1 text-sm whitespace-pre-line break-words text-surface-800 dark:text-surface-100">
                {{ hallazgo[campo.clave] }}
              </dd>
            </div>
          </dl>

          <!-- Sus archivos (V65, P6): subidos o vinculados de una sub-fase. En un rechazado, solo se ven. -->
          <ArchivosHallazgo
            :proyecto-id="proyectoId"
            :hallazgo="hallazgo"
            :editable="puedeEditar && hallazgo.estado !== 'RECHAZADO'"
          />

          <!-- La revisión (V64, P5): el estado en palabras, quién y cuándo, y por qué si se rechazó. -->
          <div class="mt-4 flex flex-col gap-2" :data-testid="`revision-hallazgo-${hallazgo.id}`">
            <div class="flex flex-wrap items-center justify-between gap-2">
              <Tag
                :value="ESTADO_HALLAZGO[hallazgo.estado].texto"
                :icon="ESTADO_HALLAZGO[hallazgo.estado].icono"
                :severity="ESTADO_HALLAZGO[hallazgo.estado].severidad"
                data-testid="estado-hallazgo"
              />
              <div v-if="puedeRevisar" class="flex flex-wrap items-center gap-1">
                <Button
                  v-if="hallazgo.estado !== 'ACEPTADO'"
                  label="Aceptar"
                  icon="pi pi-check"
                  size="small"
                  outlined
                  :aria-label="`Aceptar el hallazgo N° ${numeros.get(hallazgo.id)}`"
                  :loading="revisar.isPending.value && revisar.variables.value?.id === hallazgo.id && revisar.variables.value?.motivo == null"
                  data-testid="aceptar-hallazgo"
                  @click="onAceptar(hallazgo)"
                />
                <Button
                  v-if="hallazgo.estado !== 'RECHAZADO'"
                  label="Rechazar"
                  icon="pi pi-times"
                  size="small"
                  severity="danger"
                  text
                  :aria-label="`Rechazar el hallazgo N° ${numeros.get(hallazgo.id)}`"
                  data-testid="rechazar-hallazgo"
                  @click="abrirRechazo(hallazgo)"
                />
              </div>
            </div>
            <div v-if="firma(hallazgo)" class="pregunta-revision" :class="firma(hallazgo)!.clase" data-testid="firma-hallazgo">
              <span class="revision-avatar" aria-hidden="true">{{ firma(hallazgo)!.iniciales }}</span>
              <div class="flex min-w-0 flex-1 flex-col gap-0.5">
                <p class="revision-firma">
                  <i :class="firma(hallazgo)!.icono" aria-hidden="true" />
                  <span>
                    <span class="font-semibold">{{ firma(hallazgo)!.verbo }} por {{ firma(hallazgo)!.nombre }}</span>
                    <span class="revision-fecha"> · {{ firma(hallazgo)!.cuando }}</span>
                  </span>
                </p>
                <p v-if="hallazgo.estado === 'RECHAZADO' && hallazgo.motivoRechazo" class="revision-motivo" data-testid="motivo-hallazgo">
                  <span class="font-semibold">Motivo:</span> {{ hallazgo.motivoRechazo }}
                </p>
                <p v-if="hallazgo.estado === 'RECHAZADO'" class="text-xs">Queda como registro: no se edita ni se borra.</p>
              </div>
            </div>
          </div>

          <p class="mt-4 flex items-center gap-2 border-t border-surface-200 pt-3 text-xs texto-secundario dark:border-surface-800">
            <span class="iniciales-autor" aria-hidden="true">{{ inicialesDe(nombreDe(hallazgo.creadoPor)) }}</span>
            <span>
              <span class="font-semibold text-surface-800 dark:text-surface-100">{{ nombreDe(hallazgo.creadoPor) }}</span>
              · {{ formatearFechaHora(hallazgo.creadoEn) }}
            </span>
          </p>
        </li>
      </ul>
    </template>
  </Card>

  <Dialog
    v-model:visible="abierto"
    modal
    :header="enEdicion ? 'Editar hallazgo' : 'Nuevo hallazgo'"
    class="w-[min(40rem,94vw)]"
  >
    <form class="flex flex-col gap-4 pt-1" @submit.prevent="guardar">
      <Message v-if="errorServidor" severity="error" size="small">{{ errorServidor }}</Message>

      <div v-for="campo in CAMPOS_HALLAZGO" :key="campo.clave" class="flex flex-col gap-1.5">
        <label :for="`hallazgo-${campo.clave}`" :class="claseLabel">{{ campo.etiqueta }}</label>
        <Textarea
          :id="`hallazgo-${campo.clave}`"
          v-model="form[campo.clave]"
          rows="2"
          auto-resize
          fluid
          :invalid="!!errores[campo.clave]"
        />
        <small class="text-xs texto-secundario">{{ campo.ayuda }}</small>
        <Message v-if="errores[campo.clave]" severity="error" size="small" variant="simple">
          {{ errores[campo.clave] }}
        </Message>
      </div>

      <div class="flex flex-col gap-3 sm:flex-row sm:items-end sm:gap-6">
        <div class="flex flex-col gap-1.5">
          <label for="hallazgo-impacto" :class="claseLabel">Impacto</label>
          <Select
            v-model="impacto"
            input-id="hallazgo-impacto"
            :options="OPCIONES_IMPACTO"
            option-label="etiqueta"
            option-value="valor"
            class="sm:w-48"
            data-testid="campo-impacto"
          />
          <small class="text-xs texto-secundario">Qué tan grave es el efecto del hallazgo en los estados financieros.</small>
        </div>
        <div class="flex items-center gap-2 sm:pb-6">
          <Checkbox v-model="debilidadControlInterno" input-id="hallazgo-debilidad" binary data-testid="campo-debilidad" />
          <label for="hallazgo-debilidad" class="text-sm">Es una debilidad de control interno</label>
        </div>
      </div>

      <div class="flex justify-end gap-2 pt-1">
        <Button
          type="button"
          label="Cancelar"
          text
          :disabled="guardando"
          @click="abierto = false"
        />
        <Button
          type="submit"
          :label="enEdicion ? 'Guardar cambios' : 'Agregar'"
          :loading="guardando"
        />
      </div>
    </form>
  </Dialog>

  <Dialog v-model:visible="dialogoRechazo" modal header="Rechazar hallazgo" class="w-[min(30rem,92vw)]">
    <form class="flex flex-col gap-3 pt-1" @submit.prevent="confirmarRechazo">
      <p v-if="aRechazar" class="pregunta-citada">{{ titularDe(aRechazar) }}</p>
      <Message v-if="errorMotivo" severity="error" size="small" :closable="false">{{ errorMotivo }}</Message>
      <div class="flex flex-col gap-1.5">
        <label for="motivo-rechazo-hallazgo" class="text-sm font-medium">Motivo</label>
        <Textarea
          id="motivo-rechazo-hallazgo"
          v-model="motivo"
          rows="3"
          auto-resize
          fluid
          autofocus
          :maxlength="MAX_TEXTO_LARGO"
        />
        <p class="text-xs texto-secundario">Quien lo registró lo verá. El hallazgo queda como registro, sin borrarse.</p>
      </div>
    </form>
    <template #footer>
      <Button label="Cancelar" text severity="secondary" @click="aRechazar = null" />
      <Button
        label="Rechazar"
        icon="pi pi-times"
        severity="danger"
        :loading="revisar.isPending.value"
        data-testid="confirmar-rechazo-hallazgo"
        @click="confirmarRechazo"
      />
    </template>
  </Dialog>
</template>
