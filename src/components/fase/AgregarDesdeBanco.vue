<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import Dialog from 'primevue/dialog'
import Button from 'primevue/button'
import Checkbox from 'primevue/checkbox'
import InputText from 'primevue/inputtext'
import IconField from 'primevue/iconfield'
import InputIcon from 'primevue/inputicon'
import Message from 'primevue/message'
import Select from 'primevue/select'
import EsqueletoLista from '@/components/esqueleto/EsqueletoLista.vue'
import ErrorDeCarga from '@/components/ErrorDeCarga.vue'
import EstadoVacio from '@/components/EstadoVacio.vue'
import { useBancoPreguntas } from '@/composables/useBancoPreguntas'
import { useAgregarDesdeBanco } from '@/composables/usePreguntasCuestionario'
import { agruparPorCategoria, comparable } from '@/lib/bancoPreguntas'
import { nombreComparable } from '@/lib/ciclos'
import { mostrarError } from '@/lib/errores'
import { toastExito, toastInfo } from '@/lib/toast'
import type { PreguntaCuestionario } from '@/api/preguntasCuestionario'

/**
 * Agregar preguntas del banco de control interno (V57) a la 3.1, sin escribirlas. Un popup, para no cargar la pantalla
 * del proyecto: se elige **adónde** van —uno de los ciclos del proyecto o «Sin ciclo» (V58)—, se filtra por la
 * categoría del banco, se marcan y se agregan. Se **copian** como pendientes, con la misma revisión que las escritas a
 * mano.
 *
 * Las categorías son del banco y los ciclos de cada proyecto: no se adivina una por el nombre de la otra. Las preguntas
 * que el destino elegido ya tiene (mismo texto, sin mirar mayúsculas, tildes ni signos) no se pueden marcar, y lo dice.
 */
const props = defineProps<{
  faseId: number
  /** Los ciclos del proyecto. */
  ciclos: { id: number; nombre: string }[]
  /** Todas las preguntas de la 3.1, para saber cuáles ya tiene cada destino. */
  preguntas: PreguntaCuestionario[]
  /**
   * El destino con el que se abre: un ciclo, `null` (sin ciclo) o `undefined` (sin elegir: desde el botón general).
   */
  destinoInicial?: number | null
}>()
const visible = defineModel<boolean>('visible', { required: true })

const banco = useBancoPreguntas(visible)
const agregar = useAgregarDesdeBanco(() => props.faseId)

/** «Sin ciclo» en el Select: PrimeVue toma `null` como «nada elegido». */
const SIN_CICLO = 'sin-ciclo'
const TODAS = '__todas__'
type Destino = number | typeof SIN_CICLO

const destino = ref<Destino | null>(null)
const categoria = ref<string>(TODAS)
const busqueda = ref('')
const elegidas = ref<number[]>([])
const errorDestino = ref('')

watch(
  visible,
  (abierto) => {
    if (!abierto) return
    destino.value = props.destinoInicial === undefined ? null : (props.destinoInicial ?? SIN_CICLO)
    categoria.value = TODAS
    busqueda.value = ''
    elegidas.value = []
    errorDestino.value = ''
  },
  { immediate: true },
)

const opcionesDestino = computed(() => [
  ...props.ciclos.map((c) => ({ valor: c.id as Destino, etiqueta: c.nombre })),
  { valor: SIN_CICLO as Destino, etiqueta: 'Sin ciclo' },
])
const cicloDestino = computed<number | null>(() => (destino.value === SIN_CICLO ? null : destino.value))
const nombreDestino = computed(() =>
  destino.value === SIN_CICLO ? 'sin ciclo' : `«${props.ciclos.find((c) => c.id === destino.value)?.nombre ?? ''}»`,
)

const categorias = computed(() => agruparPorCategoria(banco.data.value ?? []))
const opcionesCategoria = computed(() => [
  { valor: TODAS, etiqueta: 'Todas las categorías' },
  ...categorias.value.map((c) => ({ valor: c.categoria, etiqueta: `${c.categoria} (${c.preguntas.length})` })),
])

/** Lo que el destino elegido ya tiene; sin destino, nada (todavía no se sabe contra qué comparar). */
const yaEnElDestino = computed(() => {
  if (destino.value === null) return new Set<string>()
  return new Set(
    props.preguntas.filter((p) => (p.cicloId ?? null) === cicloDestino.value).map((p) => comparable(p.texto)),
  )
})

const visibles = computed(() => {
  const buscado = nombreComparable(busqueda.value)
  return categorias.value
    .filter((c) => categoria.value === TODAS || c.categoria === categoria.value)
    .map((c) => ({
      categoria: c.categoria,
      preguntas: c.preguntas
        .filter((p) => !buscado || nombreComparable(p.texto).includes(buscado))
        .map((p) => ({ ...p, yaEsta: yaEnElDestino.value.has(comparable(p.texto)) })),
    }))
    .filter((c) => c.preguntas.length)
})

// Si al cambiar de destino alguna marcada pasa a «ya está», se desmarca: no se mandaría igual.
watch(yaEnElDestino, (ya) => {
  const deTodas = new Map((banco.data.value ?? []).map((p) => [p.id, p.texto]))
  elegidas.value = elegidas.value.filter((id) => !ya.has(comparable(deTodas.get(id) ?? '')))
})

const disponibles = computed(() => visibles.value.flatMap((c) => c.preguntas.filter((p) => !p.yaEsta)))
const todasMarcadas = computed(
  () => disponibles.value.length > 0 && disponibles.value.every((p) => elegidas.value.includes(p.id)),
)

function alternarTodas() {
  const ids = disponibles.value.map((p) => p.id)
  elegidas.value = todasMarcadas.value
    ? elegidas.value.filter((id) => !ids.includes(id))
    : [...new Set([...elegidas.value, ...ids])]
}

async function confirmar() {
  if (!elegidas.value.length) return
  if (destino.value === null) {
    errorDestino.value = 'Elige a qué ciclo van, o «Sin ciclo»'
    return
  }
  try {
    const r = await agregar.mutateAsync({ cicloId: cicloDestino.value, preguntaIds: elegidas.value })
    const n = r.creadas.length
    if (n) {
      toastExito(
        `Se ${n === 1 ? 'agregó 1 pregunta' : `agregaron ${n} preguntas`} ${destino.value === SIN_CICLO ? 'sin ciclo' : `a ${nombreDestino.value}`}, pendientes de revisión.`,
        'Desde el banco',
      )
    }
    if (r.omitidas) {
      toastInfo(
        `${r.omitidas === 1 ? '1 pregunta ya estaba' : `${r.omitidas} preguntas ya estaban`} en ese destino.`,
        'Desde el banco',
      )
    }
    visible.value = false
  } catch (e) {
    mostrarError(e)
  }
}
</script>

<template>
  <Dialog
    v-model:visible="visible"
    modal
    header="Agregar desde el banco de preguntas"
    class="w-[min(46rem,94vw)]"
    data-testid="dialogo-desde-banco"
  >
    <div class="flex flex-col gap-3">
      <p class="text-sm texto-secundario">
        Elige adónde van, marca las preguntas y agrégalas: quedan pendientes y se revisan como las demás.
      </p>

      <div class="flex flex-col gap-1.5">
        <label for="destino-banco" class="etiqueta-campo">Agregar a</label>
        <Select
          v-model="destino"
          input-id="destino-banco"
          :options="opcionesDestino"
          option-label="etiqueta"
          option-value="valor"
          placeholder="Elige un ciclo, o «Sin ciclo»"
          :invalid="!!errorDestino"
          class="sm:w-80"
          data-testid="destino-banco"
          @update:model-value="errorDestino = ''"
        />
        <Message v-if="errorDestino" severity="error" size="small" variant="simple">{{ errorDestino }}</Message>
      </div>

      <div class="flex flex-col gap-2 sm:flex-row">
        <Select
          v-model="categoria"
          input-id="categoria-banco"
          :options="opcionesCategoria"
          option-label="etiqueta"
          option-value="valor"
          aria-label="Categoría del banco"
          class="sm:w-72"
          data-testid="categoria-banco"
        />
        <IconField class="flex-1 min-w-0">
          <InputIcon class="pi pi-search" />
          <InputText
            id="buscar-banco"
            v-model="busqueda"
            placeholder="Buscar en el banco"
            aria-label="Buscar en el banco"
            fluid
          />
        </IconField>
      </div>

      <EsqueletoLista v-if="banco.isPending.value" :filas="4" :con-avatar="false" />
      <ErrorDeCarga v-else-if="banco.isError.value" :consulta="banco" mensaje="No se pudo cargar el banco de preguntas." />
      <EstadoVacio
        v-else-if="!categorias.length"
        icono="pi pi-list-check"
        titulo="El banco todavía no tiene preguntas"
        detalle="Las carga el administrador del sistema."
      />
      <p v-else-if="!visibles.length" class="text-sm texto-secundario" data-testid="sin-resultados">
        Ninguna pregunta del banco coincide con la búsqueda.
      </p>

      <template v-else>
        <div class="flex items-center gap-2 border-b border-surface-200 pb-2 dark:border-surface-700">
          <Checkbox
            :model-value="todasMarcadas"
            input-id="banco-todas"
            binary
            :disabled="!disponibles.length"
            @update:model-value="alternarTodas"
          />
          <label for="banco-todas" class="text-sm font-medium">
            Marcar todas las que se ven ({{ disponibles.length }})
          </label>
        </div>

        <div class="max-h-[46vh] overflow-y-auto pr-1">
          <section v-for="c in visibles" :key="c.categoria" class="mb-3 last:mb-0">
            <h3 class="mb-1.5 flex items-center gap-1.5 text-xs font-bold uppercase tracking-wide texto-secundario">
              <i class="pi pi-tag text-[0.7rem]" aria-hidden="true" />{{ c.categoria }}
            </h3>
            <ul class="flex flex-col gap-1">
              <li
                v-for="p in c.preguntas"
                :key="p.id"
                class="flex items-start gap-2 rounded-md px-2 py-1.5"
                :class="p.yaEsta ? '' : 'hover:bg-surface-50 dark:hover:bg-surface-800'"
                data-testid="pregunta-banco"
              >
                <Checkbox
                  v-model="elegidas"
                  :input-id="`banco-${p.id}`"
                  :value="p.id"
                  :disabled="p.yaEsta"
                  class="mt-0.5"
                />
                <label :for="`banco-${p.id}`" class="text-sm leading-snug">
                  {{ p.texto }}
                  <span v-if="p.yaEsta" class="block text-xs texto-secundario" data-testid="ya-esta">
                    Ya está {{ destino === SIN_CICLO ? 'entre las preguntas sin ciclo' : `en ${nombreDestino}` }}.
                  </span>
                </label>
              </li>
            </ul>
          </section>
        </div>
      </template>
    </div>

    <template #footer>
      <Button label="Cancelar" text severity="secondary" @click="visible = false" />
      <Button
        :label="elegidas.length ? `Agregar (${elegidas.length})` : 'Agregar'"
        icon="pi pi-plus"
        :disabled="!elegidas.length"
        :loading="agregar.isPending.value"
        data-testid="confirmar-desde-banco"
        @click="confirmar"
      />
    </template>
  </Dialog>
</template>
