<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { useRouter } from 'vue-router'
import Button from 'primevue/button'
import Card from 'primevue/card'
import DatePicker from 'primevue/datepicker'
import Select from 'primevue/select'
import PageHeader from '@/components/PageHeader.vue'
import EsqueletoLista from '@/components/esqueleto/EsqueletoLista.vue'
import ErrorDeCarga from '@/components/ErrorDeCarga.vue'
import EstadoVacio from '@/components/EstadoVacio.vue'
import LineaActividad from '@/components/proyecto/LineaActividad.vue'
import { SIN_FILTROS_ACTIVIDAD, useActividadProyecto, type FiltrosActividadUI } from '@/composables/useActividad'
import { useIndiceFases } from '@/composables/useFases'
import { useMiembros, useProyecto } from '@/composables/useProyectos'
import { GRUPOS_ACTIVIDAD, porDia } from '@/lib/actividad'
import { diaEnBolivia, nombreDelDia } from '@/lib/fecha'

/**
 * La bitácora del proyecto (V59, pedido del autor del 2026-10-09): todo lo que pasó en el proyecto, por día, con
 * filtros por sub-fase, persona, tipo y fechas. La ve todo el equipo; el administrador, a mirar. Se llega desde la
 * tarjeta «Actividad reciente» de la pantalla del proyecto.
 */
const props = defineProps<{ id: string }>()
const proyectoId = computed(() => Number(props.id))
const router = useRouter()

const POR_PAGINA = 25
const proyecto = useProyecto(proyectoId)
const indice = useIndiceFases(proyectoId)
const miembros = useMiembros(proyectoId)

const pagina = ref(0)
const filtros = ref<FiltrosActividadUI>({ ...SIN_FILTROS_ACTIVIDAD })
// Filtrar desde una página avanzada la dejaría vacía: se vuelve a la primera.
watch(filtros, () => (pagina.value = 0), { deep: true })
const actividad = useActividadProyecto(proyectoId, pagina, filtros, POR_PAGINA)

const opcionesFase = computed(
  () =>
    indice.data.value?.flatMap((g) => g.fases.map((f) => ({ etiqueta: `${f.codigo} · ${f.nombre}`, valor: f.id }))) ??
    [],
)
const opcionesPersona = computed(
  () => miembros.data.value?.map((m) => ({ etiqueta: m.nombre, valor: m.usuarioId })) ?? [],
)
const opcionesGrupo = GRUPOS_ACTIVIDAD.map((g) => ({ etiqueta: g.etiqueta, valor: g.valor }))

const hayFiltros = computed(() => Object.values(filtros.value).some((v) => v != null))
function limpiarFiltros() {
  filtros.value = { ...SIN_FILTROS_ACTIVIDAD }
}

const entradas = computed(() => actividad.data.value?.content ?? [])
const total = computed(() => actividad.data.value?.page.totalElements ?? 0)
const paginas = computed(() => actividad.data.value?.page.totalPages ?? 0)
const dias = computed(() => porDia(entradas.value, diaEnBolivia))
const ahora = computed(() => (actividad.dataUpdatedAt.value ? new Date(actividad.dataUpdatedAt.value) : new Date()))
const hayReconstruidas = computed(() => entradas.value.some((e) => e.reconstruida))
</script>

<template>
  <Button
    text
    size="small"
    severity="secondary"
    icon="pi pi-arrow-left"
    label="Volver al proyecto"
    class="-ml-2 mb-2"
    @click="router.push({ name: 'proyecto-detalle', params: { id } })"
  />
  <PageHeader titulo="Bitácora del proyecto" :subtitulo="proyecto.data.value?.nombre" />

  <div class="filtros-bitacora-proyecto" data-testid="filtros-bitacora">
    <Select
      v-model="filtros.faseId"
      :options="opcionesFase"
      option-label="etiqueta"
      option-value="valor"
      placeholder="Todas las sub-fases"
      show-clear
      aria-label="Filtrar por sub-fase"
    />
    <Select
      v-model="filtros.usuarioId"
      :options="opcionesPersona"
      option-label="etiqueta"
      option-value="valor"
      placeholder="Todas las personas"
      show-clear
      aria-label="Filtrar por persona"
    />
    <Select
      v-model="filtros.grupo"
      :options="opcionesGrupo"
      option-label="etiqueta"
      option-value="valor"
      placeholder="Todo tipo de actividad"
      show-clear
      aria-label="Filtrar por tipo de actividad"
    />
    <DatePicker
      v-model="filtros.desde"
      date-format="dd/mm/yy"
      placeholder="Desde"
      show-button-bar
      :max-date="filtros.hasta ?? undefined"
      aria-label="Desde qué fecha"
    />
    <DatePicker
      v-model="filtros.hasta"
      date-format="dd/mm/yy"
      placeholder="Hasta"
      show-button-bar
      :min-date="filtros.desde ?? undefined"
      aria-label="Hasta qué fecha"
    />
    <Button v-if="hayFiltros" label="Limpiar" icon="pi pi-times" severity="secondary" text @click="limpiarFiltros" />
  </div>

  <Card>
    <template #content>
      <EsqueletoLista v-if="actividad.isPending.value" :filas="6" />

      <ErrorDeCarga v-else-if="actividad.isError.value" :consulta="actividad" mensaje="No se pudo cargar la bitácora." />

      <EstadoVacio
        v-else-if="!entradas.length"
        :icono="hayFiltros ? 'pi pi-search' : 'pi pi-history'"
        :titulo="hayFiltros ? 'Nada coincide con los filtros' : 'Todavía no hay actividad'"
        :detalle="hayFiltros ? undefined : 'Aquí aparecen las firmas, las preguntas, los archivos y los cambios del equipo.'"
      >
        <Button v-if="hayFiltros" label="Limpiar filtros" text @click="limpiarFiltros" />
      </EstadoVacio>

      <div v-else class="flex flex-col gap-6">
        <section v-for="grupo in dias" :key="grupo.dia" data-testid="dia-bitacora">
          <h2 class="dia-actividad">{{ nombreDelDia(grupo.entradas[0]!.creadoEn, ahora) }}</h2>
          <ul class="lista-actividad">
            <LineaActividad
              v-for="e in grupo.entradas"
              :key="e.id"
              :entrada="e"
              :proyecto-id="proyectoId"
              :ahora="ahora"
              completo
            />
          </ul>
        </section>
      </div>

      <div v-if="paginas > 1" class="flex flex-wrap items-center justify-between gap-3 mt-6" data-testid="paginas-bitacora">
        <Button
          label="Más recientes"
          icon="pi pi-arrow-left"
          severity="secondary"
          text
          size="small"
          :disabled="pagina === 0"
          @click="pagina--"
        />
        <span class="text-sm texto-secundario">Página {{ pagina + 1 }} de {{ paginas }} · {{ total }} entradas</span>
        <Button
          label="Anteriores"
          icon="pi pi-arrow-right"
          icon-pos="right"
          severity="secondary"
          text
          size="small"
          :disabled="pagina >= paginas - 1"
          @click="pagina++"
        />
      </div>

      <p v-if="hayReconstruidas" class="text-xs texto-secundario mt-6" data-testid="nota-reconstruida">
        <i class="pi pi-history text-[0.7rem]" aria-hidden="true" /> Las entradas «reconstruidas» se armaron con lo que el
        sistema ya guardaba antes de que existiera esta bitácora: firmas, preguntas, archivos, hallazgos e invitaciones.
      </p>
    </template>
  </Card>
</template>
