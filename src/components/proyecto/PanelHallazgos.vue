<script setup lang="ts">
import { computed, reactive, ref, toRef, watch } from 'vue'
import Card from 'primevue/card'
import EsqueletoLista from '@/components/esqueleto/EsqueletoLista.vue'
import Button from 'primevue/button'
import Dialog from 'primevue/dialog'
import Textarea from 'primevue/textarea'
import Message from 'primevue/message'
import { useConfirm } from 'primevue/useconfirm'
import {
  useHallazgos,
  useCrearHallazgo,
  useActualizarHallazgo,
  useBorrarHallazgo,
} from '@/composables/useHallazgos'
import { useMiembros } from '@/composables/useProyectos'
import { CAMPOS_HALLAZGO, hallazgoSchema, type HallazgoForm } from '@/schemas/hallazgo'
import { mensajeError, mostrarError } from '@/lib/errores'
import { toastExito } from '@/lib/toast'
import { formatearFechaHora } from '@/lib/fecha'
import type { Hallazgo } from '@/api/hallazgos'
import ErrorDeCarga from '@/components/ErrorDeCarga.vue'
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
 */
const props = defineProps<{ proyectoId: number; puedeEditar: boolean }>()

const confirm = useConfirm()

const query = useHallazgos(() => props.proyectoId)
const crear = useCrearHallazgo(() => props.proyectoId)
const actualizar = useActualizarHallazgo(() => props.proyectoId)
const borrar = useBorrarHallazgo(() => props.proyectoId)

const { data: miembros } = useMiembros(toRef(props, 'proyectoId'))
function nombreDe(usuarioId: number): string {
  return miembros.value?.find((m) => m.usuarioId === usuarioId)?.nombre ?? `Usuario #${usuarioId}`
}

const filas = computed(() => query.data.value ?? [])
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

watch(abierto, (v) => {
  if (!v) return
  const h = enEdicion.value
  errores.value = {}
  errorServidor.value = ''
  for (const campo of CAMPOS_HALLAZGO) form[campo.clave] = h?.[campo.clave] ?? ''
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

  try {
    if (enEdicion.value) await actualizar.mutateAsync({ id: enEdicion.value.id, body: r.data })
    else await crear.mutateAsync(r.data)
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

const claseLabel = 'text-sm font-medium text-surface-900 dark:text-surface-100'
</script>

<template>
  <Card>
    <template #title>
      <div class="flex flex-wrap items-center justify-between gap-2">
        <span>Hallazgos</span>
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

      <ul v-else class="flex flex-col gap-3 mt-1">
        <li
          v-for="hallazgo in filas"
          :key="hallazgo.id"
          class="rounded-lg border border-surface-200 dark:border-surface-800 p-4"
        >
          <div class="flex items-start justify-between gap-3">
            <p class="text-xs text-surface-600 dark:text-surface-400">
              {{ nombreDe(hallazgo.creadoPor) }} · {{ formatearFechaHora(hallazgo.creadoEn) }}
            </p>
            <div v-if="puedeEditar" class="flex items-center gap-1 shrink-0 -mt-1.5 -mr-1.5">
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

          <dl class="mt-2 flex flex-col gap-2">
            <div v-for="campo in camposLlenos(hallazgo)" :key="campo.clave">
              <dt class="text-xs font-semibold text-surface-600 dark:text-surface-400 uppercase tracking-wide">
                {{ campo.etiqueta }}
              </dt>
              <dd class="text-sm whitespace-pre-line">{{ hallazgo[campo.clave] }}</dd>
            </div>
          </dl>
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
        <small class="text-xs text-surface-600 dark:text-surface-400">{{ campo.ayuda }}</small>
        <Message v-if="errores[campo.clave]" severity="error" size="small" variant="simple">
          {{ errores[campo.clave] }}
        </Message>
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
</template>
