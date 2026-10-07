<script setup lang="ts">
import EtiquetaTareas from '@/components/EtiquetaTareas.vue'
import { useConteoDeTareas } from '@/composables/useNotas'
import { avisosDelEquipoConRotulo } from '@/lib/proyectos'
import { computed, ref, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import DataTable, { type DataTablePageEvent } from 'primevue/datatable'
import EsqueletoTabla from '@/components/esqueleto/EsqueletoTabla.vue'
import Column from 'primevue/column'
import Button from 'primevue/button'
import Tag from 'primevue/tag'
import Message from 'primevue/message'
import InputText from 'primevue/inputtext'
import IconField from 'primevue/iconfield'
import InputIcon from 'primevue/inputicon'
import Select from 'primevue/select'
import PageHeader from '@/components/PageHeader.vue'
import EstadoVacio from '@/components/EstadoVacio.vue'
import ProgresoProyecto from '@/components/proyecto/ProgresoProyecto.vue'
import { useProyectos, usePeriodos } from '@/composables/useProyectos'
import { useDebounce } from '@/composables/useDebounce'
import { SIN_PERIODO, etiquetaPeriodo } from '@/lib/periodo'
import { mensajeError } from '@/lib/errores'
import {
  ETIQUETA_ESTADO_PROYECTO,
  SEVERIDAD_ESTADO_PROYECTO,
  type EstadoProyecto,
} from '@/types/domain'
import type { ProyectoListItem } from '@/api/proyectos'

/**
 * Figura 19 — Lista de proyectos.
 * `GET /proyectos` es autoscoped: un usuario ve solo donde es miembro,
 * ADMINISTRADOR ve todos. Paginado del lado del servidor (Pageable de Spring).
 */
const router = useRouter()
const route = useRoute()

const TAMANO = 10
const pagina = ref(0)

// --- Búsqueda y filtro ------------------------------------------------------

/** Lo que se ve en el input (inmediato) vs. lo que dispara la petición (demorado). */
const busqueda = ref('')
const busquedaDemorada = useDebounce(busqueda, 300)
const estado = ref<EstadoProyecto | null>(estadoDeLaUrl())

/**
 * Los indicadores del panel llevan acá con el estado en la URL (`?estado=EN_REVISION`, 2026-10-02). Se lee al entrar
 * y se mantiene al día al cambiar el filtro, para que recargar la página no lo pierda. Un valor que no es un estado
 * se ignora.
 */
function estadoDeLaUrl(): EstadoProyecto | null {
  const valor = route.query.estado
  return typeof valor === 'string' && valor in ETIQUETA_ESTADO_PROYECTO ? (valor as EstadoProyecto) : null
}

watch(estado, (valor) => {
  void router.replace({ query: { ...route.query, estado: valor ?? undefined } })
})

const ESTADOS: { valor: EstadoProyecto | null; etiqueta: string }[] = [
  { valor: null, etiqueta: 'Todos los estados' },
  ...(Object.keys(ETIQUETA_ESTADO_PROYECTO) as EstadoProyecto[]).map((valor) => ({
    valor,
    etiqueta: ETIQUETA_ESTADO_PROYECTO[valor],
  })),
]

/**
 * Los períodos salen del backend (no se inventan acá) porque solo existen los
 * que tienen algún proyecto, y vienen ya ordenados del más reciente al más
 * antiguo. La lista **no** arranca filtrada: mostrar todo por defecto evita que
 * un proyecto de un semestre anterior parezca haber desaparecido.
 */
const periodos = usePeriodos()
const periodo = ref<string | null>(null)

const OPCIONES_PERIODO = computed(() => [
  { valor: null, etiqueta: 'Todos los períodos' },
  ...(periodos.data.value ?? []).map((p) => ({ valor: p, etiqueta: etiquetaPeriodo(p) })),
  // Va al final y se agrega a mano: no es una cohorte, así que `/periodos` no
  // la devuelve. Sirve para que el ADMINISTRADOR encuentre los proyectos
  // anteriores al campo y les asigne una cuando exista la edición.
  { valor: SIN_PERIODO, etiqueta: 'Sin período asignado' },
])

const filtros = computed(() => ({
  q: busquedaDemorada.value,
  estado: estado.value,
  periodo: periodo.value,
}))
const hayFiltros = computed(
  () => busqueda.value.trim() !== '' || estado.value !== null || periodo.value !== null,
)

// Filtrar estando en la página 3 dejaría la tabla vacía: el resultado filtrado
// tiene menos páginas y el paginador apuntaría a una que ya no existe.
watch(filtros, () => {
  pagina.value = 0
})

function limpiarFiltros() {
  busqueda.value = ''
  estado.value = null
  periodo.value = null
}

const query = useProyectos(pagina, filtros, TAMANO)

const filas = computed(() => query.data.value?.content ?? [])
const total = computed(() => query.data.value?.page.totalElements ?? 0)
const primeraFila = computed(() => pagina.value * TAMANO)

/** Sin proyectos y sin filtros aplicados: la lista está vacía de verdad. */
const vacioDeVerdad = computed(
  () => !query.isPending.value && !hayFiltros.value && total.value === 0,
)

function onPagina(evento: DataTablePageEvent) {
  pagina.value = evento.page
}

function abrir(proyecto: ProyectoListItem) {
  router.push({ name: 'proyecto-detalle', params: { id: proyecto.id } })
}

/** Mis tareas pendientes por proyecto, para la etiqueta junto al nombre (B5). */
const { porProyecto: tareasPorProyecto } = useConteoDeTareas()
</script>

<template>
  <PageHeader titulo="Proyectos" subtitulo="Encargos de auditoría">
    <template #acciones>
      <Button
        label="Nuevo proyecto"
        icon="pi pi-plus"
        @click="router.push({ name: 'proyecto-nuevo' })"
      />
    </template>
  </PageHeader>

  <!-- Se oculta cuando no hay ningún proyecto que buscar: un buscador sobre una
       lista vacía es solo ruido. -->
  <div v-if="!vacioDeVerdad" class="@container mb-4">
    <div class="flex flex-col @md:flex-row gap-3 @md:items-center">
      <IconField class="flex-1 min-w-0">
        <InputIcon class="pi pi-search" />
        <InputText
          v-model="busqueda"
          placeholder="Buscar por nombre o entidad auditada"
          fluid
          aria-label="Buscar proyectos"
        />
      </IconField>

      <Select
        v-model="periodo"
        :options="OPCIONES_PERIODO"
        option-label="etiqueta"
        option-value="valor"
        placeholder="Todos los períodos"
        class="@md:w-60"
        aria-label="Filtrar por período"
      />

      <Select
        v-model="estado"
        :options="ESTADOS"
        option-label="etiqueta"
        option-value="valor"
        placeholder="Todos los estados"
        class="@md:w-56"
        aria-label="Filtrar por estado"
      />

      <Button
        v-if="hayFiltros"
        label="Limpiar"
        icon="pi pi-times"
        severity="secondary"
        text
        @click="limpiarFiltros"
      />
    </div>
    <p v-if="busqueda.trim()" class="text-xs texto-secundario mt-2">
      La búsqueda distingue acentos: prueba escribiéndolos tal como estén guardados.
    </p>
  </div>

  <EsqueletoTabla v-if="query.isPending.value" :filas="5" />

  <Message v-else-if="query.isError.value" severity="error" class="flex items-center gap-4">
    <span>{{ mensajeError(query.error.value) }}</span>
    <Button size="small" text label="Reintentar" @click="query.refetch()" />
  </Message>

  <!--
    Vacío por el filtro y vacío de verdad piden acciones opuestas: en el primer
    caso lo útil es deshacer el filtro, no crear un proyecto nuevo.
  -->
  <EstadoVacio
    v-else-if="!total && hayFiltros"
    icono="pi pi-search"
    titulo="Ningún proyecto coincide con la búsqueda"
    enmarcado
  >
    <Button label="Limpiar filtros" text @click="limpiarFiltros" />
  </EstadoVacio>

  <EstadoVacio
    v-else-if="!total"
    icono="pi pi-folder-open"
    titulo="Todavía no participas en ningún proyecto"
    detalle="Crea uno o espera a que un colega te invite a su equipo."
    enmarcado
  >
    <Button
      label="Crear el primero"
      icon="pi pi-plus"
      @click="router.push({ name: 'proyecto-nuevo' })"
    />
  </EstadoVacio>

  <DataTable
    v-else
    :value="filas"
    lazy
    paginator
    :rows="TAMANO"
    :first="primeraFila"
    :total-records="total"
    :loading="query.isFetching.value"
    data-key="id"
    row-hover
    class="text-sm"
    @page="onPagina"
    @row-click="abrir($event.data)"
  >
    <Column field="nombre" header="Proyecto">
      <template #body="{ data }">
        <span class="font-medium text-surface-900 dark:text-surface-0">{{ data.nombre }}</span>
        <!-- Tus tareas pendientes en este proyecto (B5, 2026-10-06): solo si hay alguna, para no llenar la lista. -->
        <div v-if="tareasPorProyecto.get(data.id)" class="mt-1.5">
          <EtiquetaTareas :conteo="tareasPorProyecto.get(data.id)!" />
        </div>
        <!--
          Sin revisor o sin socio las sub-fases no se pueden cerrar (auditoría, 2026-09-30). Desde el 2026-10-02 va como
          una etiqueta corta, con la frase entera al pasar el mouse y para el lector de pantalla: la frase repetida en
          cada fila tapaba la lista. El detalle del proyecto la sigue mostrando entera.
        -->
        <div v-if="data.faltaSocio || data.faltaRevisor" class="mt-1.5 flex flex-wrap gap-1.5">
          <span
            v-for="a in avisosDelEquipoConRotulo(data)"
            :key="a.rotulo"
            v-tooltip.top="a.aviso"
            class="inline-flex items-center gap-1 rounded-full bg-orange-50 px-2 py-0.5 text-xs font-semibold text-orange-800 ring-1 ring-orange-200 ring-inset dark:bg-orange-500/15 dark:text-orange-200 dark:ring-orange-400/30"
            data-testid="aviso-equipo"
          >
            <i class="pi pi-exclamation-triangle text-[0.7rem]" aria-hidden="true" />
            <span aria-hidden="true">{{ a.rotulo }}</span>
            <span class="sr-only">{{ a.aviso }}</span>
          </span>
        </div>
      </template>
    </Column>
    <Column field="razonSocial" header="Entidad auditada" />
    <Column field="periodo" header="Período" class="w-28">
      <template #body="{ data }">
        <span v-if="data.periodo" class="text-surface-700 dark:text-surface-200">
          {{ data.periodo }}
        </span>
        <!-- Proyectos anteriores al campo: se marcan en vez de dejar la celda
             en blanco, que se lee como un dato que falta por error. -->
        <span v-else class="text-xs texto-secundario italic">Sin período</span>
      </template>
    </Column>
    <!--
      El progreso mide sub-fases **aprobadas** (ver `progresoProyecto`); lo que
      está preparado u observado se ve como tramo claro, sin sumarse al número.
    -->
    <Column header="Progreso" class="w-44">
      <template #body="{ data }">
        <ProgresoProyecto
          :fases-total="data.fasesTotal"
          :fases-aprobadas="data.fasesAprobadas"
          :fases-iniciadas="data.fasesIniciadas"
        />
      </template>
    </Column>
    <Column field="estado" header="Estado" class="w-40">
      <template #body="{ data }">
        <Tag
          :value="ETIQUETA_ESTADO_PROYECTO[data.estado as EstadoProyecto]"
          :severity="SEVERIDAD_ESTADO_PROYECTO[data.estado as EstadoProyecto]"
        />
      </template>
    </Column>
    <Column class="w-12">
      <template #body>
        <i class="pi pi-chevron-right text-xs texto-secundario" />
      </template>
    </Column>
  </DataTable>
</template>

<style scoped>
:deep(.p-datatable-tbody > tr) {
  cursor: pointer;
}
</style>
