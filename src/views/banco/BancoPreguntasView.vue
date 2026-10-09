<script setup lang="ts">
import { computed, reactive, ref } from 'vue'
import Card from 'primevue/card'
import Button from 'primevue/button'
import Dialog from 'primevue/dialog'
import InputText from 'primevue/inputtext'
import IconField from 'primevue/iconfield'
import InputIcon from 'primevue/inputicon'
import Message from 'primevue/message'
import Select from 'primevue/select'
import Textarea from 'primevue/textarea'
import { useConfirm } from 'primevue/useconfirm'
import PageHeader from '@/components/PageHeader.vue'
import EsqueletoLista from '@/components/esqueleto/EsqueletoLista.vue'
import ErrorDeCarga from '@/components/ErrorDeCarga.vue'
import EstadoVacio from '@/components/EstadoVacio.vue'
import CargarPreguntas from '@/components/banco/CargarPreguntas.vue'
import {
  useBancoPreguntas,
  useBorrarDelBanco,
  useCrearEnBanco,
  useEditarEnBanco,
} from '@/composables/useBancoPreguntas'
import { agruparPorCategoria } from '@/lib/bancoPreguntas'
import { nombreComparable } from '@/lib/ciclos'
import { esConflictoDeEdicion, mensajeError, mostrarError } from '@/lib/errores'
import { toastExito } from '@/lib/toast'
import { MAX_CATEGORIA_BANCO, MAX_TEXTO_LARGO } from '@/schemas/limites'
import type { BancoPregunta } from '@/api/bancoPreguntas'

/**
 * El banco de preguntas de control interno (V57, pedido de auditoría del 2026-10-08). Solo el administrador (el guard
 * `soloAdministrador` de la ruta; el backend responde 403 igual): agregar, editar y borrar preguntas, y cargar varias
 * de un .txt o un .csv (`CargarPreguntas`). Los miembros las usan desde la 3.1, con «Desde el banco».
 *
 * Editar o borrar acá no cambia las preguntas ya agregadas a un proyecto: son copias.
 */
const confirm = useConfirm()
const banco = useBancoPreguntas()
const crear = useCrearEnBanco()
const editar = useEditarEnBanco()
const borrar = useBorrarDelBanco()

// --- Búsqueda, filtro y categorías plegadas -----------------------------------

const TODOS = '__todos__'
const busqueda = ref('')
const filtroCategoria = ref<string>(TODOS)

const categorias = computed(() => agruparPorCategoria(banco.data.value ?? []))
const opcionesCategoria = computed(() => [
  { valor: TODOS, etiqueta: 'Todas las categorías' },
  ...categorias.value.map((c) => ({ valor: c.categoria, etiqueta: c.categoria })),
])
const total = computed(() => banco.data.value?.length ?? 0)

const visibles = computed(() => {
  const buscado = nombreComparable(busqueda.value)
  return categorias.value
    .filter((g) => filtroCategoria.value === TODOS || g.categoria === filtroCategoria.value)
    .map((g) => ({
      categoria: g.categoria,
      total: g.preguntas.length,
      preguntas: g.preguntas.filter((p) => !buscado || nombreComparable(p.texto).includes(buscado)),
    }))
    .filter((g) => g.preguntas.length)
})

const plegados = ref<string[]>([])
const plegado = (categoria: string) => plegados.value.includes(categoria)
function alternar(categoria: string) {
  plegados.value = plegado(categoria)
    ? plegados.value.filter((c) => c !== categoria)
    : [...plegados.value, categoria]
}

// --- Alta y edición ----------------------------------------------------------

const abierto = ref(false)
const enEdicion = ref<BancoPregunta | null>(null)
const form = reactive({ categoria: '', texto: '' })
const errores = ref<Record<string, string>>({})
const errorServidor = ref('')
const guardando = computed(() => crear.isPending.value || editar.isPending.value)

function abrirAlta(categoria = '') {
  enEdicion.value = null
  form.categoria = categoria
  form.texto = ''
  errores.value = {}
  errorServidor.value = ''
  abierto.value = true
}

function abrirEdicion(p: BancoPregunta) {
  enEdicion.value = p
  form.categoria = p.categoria
  form.texto = p.texto
  errores.value = {}
  errorServidor.value = ''
  abierto.value = true
}

async function guardar() {
  errores.value = {}
  errorServidor.value = ''
  const categoria = form.categoria.replace(/\s+/g, ' ').trim()
  const texto = form.texto.trim()
  if (!categoria) errores.value.categoria = 'Escribe la categoría de la pregunta'
  else if (categoria.length > MAX_CATEGORIA_BANCO) errores.value.categoria = `Máximo ${MAX_CATEGORIA_BANCO} caracteres`
  if (!texto) errores.value.texto = 'Escribe la pregunta'
  else if (texto.length > MAX_TEXTO_LARGO) errores.value.texto = `Máximo ${MAX_TEXTO_LARGO} caracteres`
  if (Object.keys(errores.value).length) return
  try {
    if (enEdicion.value) {
      await editar.mutateAsync({ id: enEdicion.value.id, categoria, texto, version: enEdicion.value.version })
      toastExito('Se guardó la pregunta.', 'Banco de preguntas')
    } else {
      await crear.mutateAsync({ categoria, texto })
      toastExito('Se agregó la pregunta al banco.', 'Banco de preguntas')
    }
    abierto.value = false
  } catch (e) {
    errorServidor.value = esConflictoDeEdicion(e)
      ? 'Otra persona cambió esta pregunta mientras la editabas. Cierra y vuelve a abrirla para ver la versión actual.'
      : mensajeError(e).replace(/^texto: /, '')
  }
}

function confirmarBorrado(p: BancoPregunta) {
  confirm.require({
    header: 'Eliminar pregunta del banco',
    message: `¿Eliminar «${p.texto.slice(0, 90)}»? Las que ya se agregaron a proyectos se quedan.`,
    icon: 'pi pi-exclamation-triangle',
    acceptProps: { label: 'Eliminar', severity: 'danger' },
    rejectProps: { label: 'Cancelar', text: true, severity: 'secondary' },
    accept: async () => {
      try {
        await borrar.mutateAsync(p.id)
        toastExito('Pregunta eliminada del banco.')
      } catch (e) {
        mostrarError(e)
      }
    },
  })
}

const cargaAbierta = ref(false)
</script>

<template>
  <PageHeader titulo="Banco de preguntas" subtitulo="Preguntas de control interno que los equipos agregan a la 3.1">
    <template #acciones>
      <Button
        label="Cargar desde archivo"
        icon="pi pi-upload"
        outlined
        data-testid="abrir-carga"
        @click="cargaAbierta = true"
      />
      <Button label="Nueva pregunta" icon="pi pi-plus" data-testid="nueva-pregunta-banco" @click="abrirAlta()" />
    </template>
  </PageHeader>

  <div class="@container mb-4">
    <div class="flex flex-col @md:flex-row gap-3 @md:items-center">
      <IconField class="flex-1 min-w-0">
        <InputIcon class="pi pi-search" />
        <InputText
          id="buscar-banco-admin"
          v-model="busqueda"
          placeholder="Buscar una pregunta"
          aria-label="Buscar una pregunta"
          fluid
        />
      </IconField>
      <Select
        v-model="filtroCategoria"
        input-id="filtro-categoria-banco"
        :options="opcionesCategoria"
        option-label="etiqueta"
        option-value="valor"
        aria-label="Categoría"
        class="@md:w-72"
      />
    </div>
    <p v-if="total" class="mt-2 text-xs texto-secundario" data-testid="total-banco">
      {{ total }} {{ total === 1 ? 'pregunta' : 'preguntas' }} en {{ categorias.length }}
      {{ categorias.length === 1 ? 'categoría' : 'categorías' }}
    </p>
  </div>

  <EsqueletoLista v-if="banco.isPending.value" :filas="5" :con-avatar="false" />
  <ErrorDeCarga v-else-if="banco.isError.value" :consulta="banco" mensaje="No se pudo cargar el banco de preguntas." />
  <EstadoVacio
    v-else-if="!total"
    icono="pi pi-list-check"
    titulo="El banco todavía no tiene preguntas"
    detalle="Agrégalas una por una o carga un .txt o un .csv."
  />
  <EstadoVacio
    v-else-if="!visibles.length"
    icono="pi pi-search"
    titulo="Ninguna pregunta coincide"
    detalle="Prueba con otra búsqueda o con todas las categorías."
  />

  <div v-else class="flex flex-col gap-4">
    <Card v-for="g in visibles" :key="g.categoria" data-testid="categoria-banco-admin">
      <template #title>
        <div class="flex flex-wrap items-center justify-between gap-2">
          <button
            type="button"
            class="flex min-w-0 items-center gap-2 text-left"
            :aria-expanded="!plegado(g.categoria)"
            :aria-controls="`categoria-${nombreComparable(g.categoria).replace(/[^a-z0-9]+/g, '-')}`"
            @click="alternar(g.categoria)"
          >
            <i
              class="pi pi-chevron-down text-sm transition-transform duration-150"
              :class="{ '-rotate-90': plegado(g.categoria) }"
              aria-hidden="true"
            />
            <i class="pi pi-tag text-sm text-primary-700 dark:text-primary-300" aria-hidden="true" />
            <span class="break-words">{{ g.categoria }}</span>
            <span
              class="rounded-full bg-surface-100 px-2 text-sm font-semibold tabular-nums text-surface-700 dark:bg-surface-800 dark:text-surface-200"
            >
              {{ g.preguntas.length === g.total ? g.total : `${g.preguntas.length} de ${g.total}` }}
            </span>
          </button>
          <Button
            label="Agregar a esta categoría"
            icon="pi pi-plus"
            size="small"
            text
            @click="abrirAlta(g.categoria)"
          />
        </div>
      </template>
      <template #content>
        <ol
          v-show="!plegado(g.categoria)"
          :id="`categoria-${nombreComparable(g.categoria).replace(/[^a-z0-9]+/g, '-')}`"
          class="flex flex-col divide-y divide-surface-200 dark:divide-surface-700"
        >
          <li
            v-for="(p, i) in g.preguntas"
            :key="p.id"
            class="flex items-start gap-3 py-2"
            data-testid="pregunta-banco-admin"
          >
            <span class="w-6 shrink-0 pt-0.5 text-right text-sm tabular-nums texto-secundario">{{ i + 1 }}</span>
            <p class="min-w-0 flex-1 text-sm leading-snug break-words">{{ p.texto }}</p>
            <div class="flex shrink-0 items-center gap-1 -my-1">
              <Button
                icon="pi pi-pencil"
                text
                rounded
                size="small"
                aria-label="Editar pregunta"
                v-tooltip.top="'Editar'"
                @click="abrirEdicion(p)"
              />
              <Button
                icon="pi pi-trash"
                text
                rounded
                size="small"
                severity="danger"
                aria-label="Eliminar pregunta"
                v-tooltip.top="'Eliminar'"
                @click="confirmarBorrado(p)"
              />
            </div>
          </li>
        </ol>
      </template>
    </Card>
  </div>

  <Dialog
    v-model:visible="abierto"
    modal
    :header="enEdicion ? 'Editar pregunta del banco' : 'Nueva pregunta del banco'"
    class="w-[min(36rem,94vw)]"
  >
    <form class="flex flex-col gap-4 pt-1" data-testid="form-banco" @submit.prevent="guardar">
      <Message v-if="errorServidor" severity="error" size="small">{{ errorServidor }}</Message>
      <div class="flex flex-col gap-1.5">
        <label for="banco-categoria" class="etiqueta-campo">Categoría</label>
        <InputText
          id="banco-categoria"
          v-model="form.categoria"
          list="categorias-banco-admin"
          autocomplete="off"
          fluid
          :maxlength="MAX_CATEGORIA_BANCO"
          :invalid="!!errores.categoria"
        />
        <datalist id="categorias-banco-admin">
          <option v-for="c in categorias" :key="c.categoria" :value="c.categoria" />
        </datalist>
        <Message v-if="errores.categoria" severity="error" size="small" variant="simple">
          {{ errores.categoria }}
        </Message>
        <small v-else class="text-xs texto-secundario">Agrupa la pregunta en el banco; el ciclo lo elige cada proyecto.</small>
      </div>
      <div class="flex flex-col gap-1.5">
        <label for="banco-texto" class="etiqueta-campo">Pregunta</label>
        <Textarea
          id="banco-texto"
          v-model="form.texto"
          rows="3"
          auto-resize
          fluid
          :maxlength="MAX_TEXTO_LARGO"
          :invalid="!!errores.texto"
        />
        <Message v-if="errores.texto" severity="error" size="small" variant="simple">{{ errores.texto }}</Message>
        <small v-else class="text-xs texto-secundario">Se copia tal cual a la 3.1 del proyecto que la agregue.</small>
      </div>
      <div class="flex justify-end gap-2 pt-1">
        <Button type="button" label="Cancelar" text :disabled="guardando" @click="abierto = false" />
        <Button
          type="submit"
          :label="enEdicion ? 'Guardar cambios' : 'Agregar'"
          :loading="guardando"
          data-testid="guardar-banco"
        />
      </div>
    </form>
  </Dialog>

  <CargarPreguntas v-model:visible="cargaAbierta" :banco="banco.data.value ?? []" />
</template>
