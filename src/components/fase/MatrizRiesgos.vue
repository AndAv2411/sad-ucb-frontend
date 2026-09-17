<script setup lang="ts">
import { computed, reactive, ref, watch } from 'vue'
import Card from 'primevue/card'
import EsqueletoTabla from '@/components/esqueleto/EsqueletoTabla.vue'
import Button from 'primevue/button'
import DataTable from 'primevue/datatable'
import Column from 'primevue/column'
import Dialog from 'primevue/dialog'
import InputText from 'primevue/inputtext'
import Textarea from 'primevue/textarea'
import Select from 'primevue/select'
import Tag from 'primevue/tag'
import Message from 'primevue/message'
import { useConfirm } from 'primevue/useconfirm'
import {
  useRiesgos,
  useCrearRiesgo,
  useActualizarRiesgo,
  useBorrarRiesgo,
} from '@/composables/useRiesgos'
import { MANEJOS, NIVELES_OPCIONES, riesgoSchema } from '@/schemas/riesgo'
import { bandaDeRiesgo, ETIQUETA_BANDA, SEVERIDAD_BANDA } from '@/lib/riesgo'
import AvisoConflicto from '@/components/fase/AvisoConflicto.vue'
import { esConflictoDeEdicion, mensajeError, mostrarError } from '@/lib/errores'
import { toastExito, toastInfo } from '@/lib/toast'
import { ETIQUETA_MANEJO_RIESGO, type ManejoRiesgo } from '@/types/domain'
import type { Riesgo, RiesgoCreate } from '@/api/riesgos'
import ErrorDeCarga from '@/components/ErrorDeCarga.vue'
import EstadoVacio from '@/components/EstadoVacio.vue'

/**
 * Matriz de riesgos (sub-fase 4.3, Figura 29).
 *
 * A diferencia del resto de la fase 1 y 2, esto no es un formulario único sino
 * un **CRUD de filas**: cada riesgo se crea, edita y borra por separado.
 *
 * `puntuacion` es una **columna generada del backend** (`impacto × probabilidad`):
 * se muestra, nunca se envía. Por eso la fila puede tener impacto y
 * probabilidad vacíos —un riesgo se anota antes de evaluarlo— y en ese caso no
 * hay puntuación ni banda que mostrar.
 */
const props = defineProps<{ faseId: number; bloqueado?: boolean }>()

const confirm = useConfirm()
const query = useRiesgos(() => props.faseId)
const crear = useCrearRiesgo(() => props.faseId)
const actualizar = useActualizarRiesgo(() => props.faseId)
const borrar = useBorrarRiesgo(() => props.faseId)

const soloLectura = computed(() => props.bloqueado === true)
const filas = computed(() => query.data.value ?? [])
const guardando = computed(() => crear.isPending.value || actualizar.isPending.value)

// --- Diálogo de alta / edición ---------------------------------------------

const abierto = ref(false)
/** `null` = alta; con un riesgo, edición. */
const enEdicion = ref<Riesgo | null>(null)
const errores = ref<Record<string, string>>({})
const errorServidor = ref('')
/** 409 al editar: otra persona guardó este riesgo mientras estaba abierto. */
const conflicto = ref(false)

const form = reactive({
  descripcion: '',
  categoria: '',
  manejoRiesgo: null as RiesgoCreate['manejoRiesgo'],
  impacto: null as number | null,
  probabilidad: null as number | null,
  estrategiaControl: '',
  comentarios: '',
  referenciaNia: '',
})

watch(abierto, (v) => {
  if (v) sembrar()
})

/**
 * Llena el diálogo con `enEdicion`. Esa fila es la foto de cuando se abrió, y
 * de ahí sale la `version` que se manda al guardar: si el listado se refresca
 * mientras el diálogo está abierto, se sigue editando sobre la misma versión y
 * el conflicto se detecta igual.
 */
function sembrar() {
  const r = enEdicion.value
  errores.value = {}
  errorServidor.value = ''
  conflicto.value = false
  form.descripcion = r?.descripcion ?? ''
  form.categoria = r?.categoria ?? ''
  form.manejoRiesgo = r?.manejoRiesgo ?? null
  form.impacto = r?.impacto ?? null
  form.probabilidad = r?.probabilidad ?? null
  form.estrategiaControl = r?.estrategiaControl ?? ''
  form.comentarios = r?.comentarios ?? ''
  form.referenciaNia = r?.referenciaNia ?? ''
}

/** Tras un conflicto: trae la versión actual del riesgo y la vuelve a cargar en el diálogo. */
async function recargarRiesgo() {
  const id = enEdicion.value?.id
  await query.refetch()
  const actual = query.data.value?.find((x) => x.id === id)
  if (!actual) {
    abierto.value = false
    toastInfo('Ese riesgo ya no está en la matriz: otra persona lo eliminó.', 'Matriz de riesgos')
    return
  }
  enEdicion.value = actual
  sembrar()
}

function abrirAlta() {
  enEdicion.value = null
  abierto.value = true
}

function abrirEdicion(riesgo: Riesgo) {
  enEdicion.value = riesgo
  abierto.value = true
}

/** Vista previa de la puntuación mientras se elige impacto y probabilidad. */
const puntuacionPrevia = computed(() =>
  form.impacto && form.probabilidad ? form.impacto * form.probabilidad : null,
)

async function guardar() {
  errores.value = {}
  errorServidor.value = ''
  conflicto.value = false

  const r = riesgoSchema.safeParse({
    descripcion: form.descripcion,
    categoria: form.categoria.trim() || null,
    manejoRiesgo: form.manejoRiesgo,
    impacto: form.impacto,
    probabilidad: form.probabilidad,
    estrategiaControl: form.estrategiaControl.trim() || null,
    comentarios: form.comentarios.trim() || null,
    referenciaNia: form.referenciaNia.trim() || null,
  })
  if (!r.success) {
    for (const issue of r.error.issues) errores.value[String(issue.path[0])] = issue.message
    return
  }

  try {
    if (enEdicion.value)
      await actualizar.mutateAsync({
        id: enEdicion.value.id,
        body: { ...r.data, version: enEdicion.value.version },
      })
    else await crear.mutateAsync(r.data)
    abierto.value = false
    toastExito(
      enEdicion.value ? 'Se guardó el riesgo.' : 'Se agregó el riesgo.',
      'Matriz de riesgos',
    )
  } catch (e) {
    if (esConflictoDeEdicion(e)) conflicto.value = true
    else errorServidor.value = mensajeError(e)
  }
}

function confirmarBorrado(riesgo: Riesgo) {
  confirm.require({
    header: 'Eliminar riesgo',
    message: `¿Eliminar "${riesgo.descripcion.slice(0, 80)}"? No se puede deshacer.`,
    icon: 'pi pi-exclamation-triangle',
    acceptProps: { label: 'Eliminar', severity: 'danger' },
    rejectProps: { label: 'Cancelar', text: true, severity: 'secondary' },
    accept: async () => {
      try {
        await borrar.mutateAsync(riesgo.id)
        toastExito('Riesgo eliminado.')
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
        <span>Matriz de riesgos</span>
        <div class="flex items-center gap-2">
          <!--
            Las sugerencias de IA no existen todavía en el backend (Sprint 9,
            bloqueado por el pago de Gemini). Se deja visible y deshabilitado
            para que la pantalla no cambie de forma cuando llegue.
          -->
          <Button
            label="Sugerencias IA"
            icon="pi pi-sparkles"
            size="small"
            outlined
            disabled
            v-tooltip.top="'Disponible próximamente'"
          />
          <Button
            v-if="!soloLectura"
            label="Agregar riesgo"
            icon="pi pi-plus"
            size="small"
            @click="abrirAlta"
          />
        </div>
      </div>
    </template>

    <template #content>
      <EsqueletoTabla v-if="query.isPending.value" :filas="3" />

      <ErrorDeCarga v-else-if="query.isError.value" :consulta="query" mensaje="No se pudieron cargar los riesgos." />

      <EstadoVacio
        v-else-if="!filas.length"
        icono="pi pi-exclamation-triangle"
        titulo="Todavía no se registró ningún riesgo"
        detalle="Cada riesgo se puntúa por impacto y probabilidad, y alimenta el mapa de calor de abajo."
      />

      <DataTable v-else :value="filas" data-key="id" class="text-sm">
        <Column field="descripcion" header="Riesgo">
          <template #body="{ data }">
            <div class="flex items-start gap-2">
              <span>{{ data.descripcion }}</span>
              <!-- Hoy nunca llega en true; se deja listo para el sprint de IA. -->
              <Tag v-if="data.sugeridoPorIa" value="IA" severity="info" class="text-xs shrink-0" />
            </div>
            <span v-if="data.referenciaNia" class="block text-xs text-surface-600 dark:text-surface-400 mt-0.5">
              {{ data.referenciaNia }}
            </span>
          </template>
        </Column>

        <Column field="categoria" header="Categoría" class="w-40">
          <template #body="{ data }">
            <span :class="data.categoria ? '' : 'text-surface-600 dark:text-surface-400'">
              {{ data.categoria ?? '—' }}
            </span>
          </template>
        </Column>

        <Column header="Impacto × Prob." class="w-32">
          <template #body="{ data }">
            <span v-if="data.impacto && data.probabilidad" class="tabular-nums">
              {{ data.impacto }} × {{ data.probabilidad }}
            </span>
            <span v-else class="text-surface-600 dark:text-surface-400">Sin evaluar</span>
          </template>
        </Column>

        <!-- La puntuación la calcula el backend: se muestra, no se edita. -->
        <Column header="Puntuación" class="w-36">
          <template #body="{ data }">
            <Tag
              v-if="data.puntuacion"
              :value="`${data.puntuacion} · ${ETIQUETA_BANDA[bandaDeRiesgo(data.puntuacion)]}`"
              :severity="SEVERIDAD_BANDA[bandaDeRiesgo(data.puntuacion)]"
            />
            <span v-else class="text-surface-600 dark:text-surface-400">—</span>
          </template>
        </Column>

        <Column field="manejoRiesgo" header="Manejo" class="w-32">
          <template #body="{ data }">
            <span :class="data.manejoRiesgo ? '' : 'text-surface-600 dark:text-surface-400'">
              {{
                data.manejoRiesgo ? ETIQUETA_MANEJO_RIESGO[data.manejoRiesgo as ManejoRiesgo] : '—'
              }}
            </span>
          </template>
        </Column>

        <Column v-if="!soloLectura" header="Acciones" class="w-28">
          <template #body="{ data }">
            <div class="flex items-center gap-1">
              <Button
                icon="pi pi-pencil"
                text
                rounded
                size="small"
                aria-label="Editar riesgo"
                v-tooltip.top="'Editar'"
                @click="abrirEdicion(data)"
              />
              <Button
                icon="pi pi-trash"
                text
                rounded
                size="small"
                severity="danger"
                aria-label="Eliminar riesgo"
                v-tooltip.top="'Eliminar'"
                @click="confirmarBorrado(data)"
              />
            </div>
          </template>
        </Column>
      </DataTable>
    </template>
  </Card>

  <Dialog
    v-model:visible="abierto"
    modal
    :header="enEdicion ? 'Editar riesgo' : 'Nuevo riesgo'"
    class="w-[min(38rem,94vw)]"
  >
    <form class="flex flex-col gap-4 pt-1" @submit.prevent="guardar">
      <Message v-if="errorServidor" severity="error" size="small">{{ errorServidor }}</Message>
      <AvisoConflicto
        v-if="conflicto"
        mensaje="Otra persona guardó este riesgo mientras lo editabas y tu cambio no se aplicó. Carga la versión actual y vuelve a aplicarlo."
        etiqueta-boton="Cargar la actual"
        :cargando="query.isFetching.value"
        @recargar="recargarRiesgo"
      />

      <div class="flex flex-col gap-1.5">
        <label for="riesgoDescripcion" :class="claseLabel">Descripción del riesgo</label>
        <Textarea
          id="riesgoDescripcion"
          v-model="form.descripcion"
          rows="3"
          auto-resize
          fluid
          :invalid="!!errores.descripcion"
        />
        <Message v-if="errores.descripcion" severity="error" size="small" variant="simple">
          {{ errores.descripcion }}
        </Message>
      </div>

      <div class="grid gap-4 sm:grid-cols-2">
        <div class="flex flex-col gap-1.5">
          <label for="riesgoCategoria" :class="claseLabel">Categoría</label>
          <InputText
            id="riesgoCategoria"
            v-model="form.categoria"
            fluid
            placeholder="Opcional"
            :invalid="!!errores.categoria"
          />
        </div>

        <div class="flex flex-col gap-1.5">
          <label for="riesgoManejo" :class="claseLabel">Manejo del riesgo</label>
          <Select
            input-id="riesgoManejo"
            v-model="form.manejoRiesgo"
            :options="MANEJOS"
            option-label="etiqueta"
            option-value="valor"
            placeholder="Sin definir"
            show-clear
            fluid
          />
        </div>

        <div class="flex flex-col gap-1.5">
          <label for="riesgoImpacto" :class="claseLabel">Impacto (1–5)</label>
          <Select
            input-id="riesgoImpacto"
            v-model="form.impacto"
            :options="NIVELES_OPCIONES"
            option-label="etiqueta"
            option-value="valor"
            placeholder="Sin evaluar"
            show-clear
            fluid
          />
        </div>

        <div class="flex flex-col gap-1.5">
          <label for="riesgoProbabilidad" :class="claseLabel">Probabilidad (1–5)</label>
          <Select
            input-id="riesgoProbabilidad"
            v-model="form.probabilidad"
            :options="NIVELES_OPCIONES"
            option-label="etiqueta"
            option-value="valor"
            placeholder="Sin evaluar"
            show-clear
            fluid
          />
        </div>
      </div>

      <!--
        La puntuación real la calcula el backend; esto es solo una vista previa
        para que se vea en qué banda va a caer antes de guardar.
      -->
      <Message v-if="puntuacionPrevia" severity="secondary" size="small" variant="simple">
        Puntuación: <strong>{{ puntuacionPrevia }}</strong> ·
        {{ ETIQUETA_BANDA[bandaDeRiesgo(puntuacionPrevia)] }}
      </Message>

      <div class="flex flex-col gap-1.5">
        <label for="riesgoEstrategia" :class="claseLabel">Estrategia de control</label>
        <Textarea
          id="riesgoEstrategia"
          v-model="form.estrategiaControl"
          rows="2"
          auto-resize
          fluid
        />
      </div>

      <div class="grid gap-4 sm:grid-cols-2">
        <div class="flex flex-col gap-1.5">
          <label for="riesgoNia" :class="claseLabel">Referencia NIA</label>
          <InputText
            id="riesgoNia"
            v-model="form.referenciaNia"
            fluid
            placeholder="Opcional"
            :invalid="!!errores.referenciaNia"
          />
        </div>
        <div class="flex flex-col gap-1.5">
          <label for="riesgoComentarios" :class="claseLabel">Comentarios</label>
          <InputText
            id="riesgoComentarios"
            v-model="form.comentarios"
            fluid
            placeholder="Opcional"
          />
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
</template>
