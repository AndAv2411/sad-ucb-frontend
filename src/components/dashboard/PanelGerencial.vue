<script setup lang="ts">
import { computed, ref } from 'vue'
import Card from 'primevue/card'
import Select from 'primevue/select'
import BarrasApiladas from '@/components/graficos/BarrasApiladas.vue'
import ErrorDeCarga from '@/components/ErrorDeCarga.vue'
import EsqueletoTabla from '@/components/esqueleto/EsqueletoTabla.vue'
import NumeroAnimado from '@/components/NumeroAnimado.vue'
import { useDashboardGerencial } from '@/composables/useDashboard'
import { LOCALE_NUMEROS } from '@/lib/formato'
import {
  desempenoPorTramo,
  etiquetaDePeriodo,
  observacionesPorSubFase,
  proporcionAprobada,
  proyectosPorPeriodo,
  SERIE_OBSERVACIONES,
  SERIES_DESEMPENO,
  SERIES_ESTADO_FASE,
  SERIES_ESTADO_PROYECTO,
  subFasesEnTodos,
} from '@/lib/indicadores'

/**
 * El panel gerencial del administrador (B3 del Dr. Mendoza, 2026-10-05; indicadores elegidos por el autor): sobre
 * todos los proyectos del sistema, o los de un período académico. Proyectos por período y estado, el estado de cada
 * sub-fase en todos los proyectos, y **dónde se concentran las observaciones**: dice en qué parte de la planificación
 * les cuesta más a los estudiantes. Lo calcula el backend (`GET /dashboard/gerencial`).
 */
/** «Todos» es un valor propio y no `null`: el `Select` de PrimeVue toma `null` como «nada elegido» y queda en blanco. */
const TODOS = 'TODOS'
const eleccion = ref(TODOS)
const periodo = computed(() => (eleccion.value === TODOS ? null : eleccion.value))
const consulta = useDashboardGerencial(periodo, true)

const opcionesPeriodo = computed(() => [
  { valor: TODOS, etiqueta: 'Todos los períodos' },
  ...(consulta.data.value?.periodosDisponibles ?? []).map((p) => ({ valor: p, etiqueta: etiquetaDePeriodo(p) })),
  { valor: 'SIN_PERIODO', etiqueta: 'Sin período' },
])

const filasProyectos = computed(() => (consulta.data.value ? proyectosPorPeriodo(consulta.data.value) : []))
const filasSubFases = computed(() => (consulta.data.value ? subFasesEnTodos(consulta.data.value) : []))
const filasObservaciones = computed(() => (consulta.data.value ? observacionesPorSubFase(consulta.data.value) : []))
const desempeno = computed(() => consulta.data.value?.desempeno ?? null)
const filasDesempeno = computed(() => (consulta.data.value ? desempenoPorTramo(consulta.data.value) : []))
/** El promedio con un decimal, con coma: 74,2. */
const promedio = computed(() =>
  desempeno.value?.promedio == null
    ? '—'
    : new Intl.NumberFormat(LOCALE_NUMEROS, { maximumFractionDigits: 1 }).format(desempeno.value.promedio),
)
const aprobada = computed(() => (consulta.data.value ? proporcionAprobada(consulta.data.value) : null))
const totalObservaciones = computed(() =>
  (consulta.data.value?.subFases ?? []).reduce((a, s) => a + s.observaciones, 0),
)
</script>

<template>
  <section aria-labelledby="titulo-panel-gerencial" class="mb-5" data-testid="panel-gerencial">
    <div class="mb-3 flex flex-wrap items-end justify-between gap-3">
      <div>
        <h2 id="titulo-panel-gerencial" class="text-lg font-bold text-primary-800 dark:text-primary-200">
          Panel gerencial
        </h2>
        <p class="text-sm texto-secundario">Todos los proyectos del sistema. Lo ves porque eres administrador.</p>
      </div>
      <div class="flex flex-col gap-1">
        <label for="periodo-gerencial" class="text-xs font-semibold texto-secundario">Período</label>
        <Select
          v-model="eleccion"
          input-id="periodo-gerencial"
          :options="opcionesPeriodo"
          option-label="etiqueta"
          option-value="valor"
          class="w-60"
        />
      </div>
    </div>

    <EsqueletoTabla v-if="consulta.isPending.value" :filas="4" />
    <ErrorDeCarga
      v-else-if="consulta.isError.value"
      :consulta="consulta"
      mensaje="No se pudo cargar el panel gerencial."
    />

    <div v-else-if="consulta.data.value" class="grid gap-5 xl:grid-cols-2">
      <Card>
        <template #title>
          <i class="titulo-icono pi pi-folder" aria-hidden="true" />
          Proyectos
          <span class="ml-1 text-base font-semibold texto-secundario">
            <NumeroAnimado :valor="consulta.data.value.totalProyectos" />
          </span>
        </template>
        <template #content>
          <BarrasApiladas
            titulo="Proyectos por período y estado"
            :series="SERIES_ESTADO_PROYECTO"
            :filas="filasProyectos"
            :unidad="['proyecto', 'proyectos']"
            vacio="No hay proyectos en este período."
          />
        </template>
      </Card>

      <Card>
        <template #title>
          <i class="titulo-icono pi pi-exclamation-circle" aria-hidden="true" />
          Observaciones
          <span class="ml-1 text-base font-semibold texto-secundario">
            <NumeroAnimado :valor="totalObservaciones" />
          </span>
        </template>
        <template #content>
          <p class="mb-3 text-xs texto-secundario">Dónde se concentran: cada «Observado» de un revisor cuenta.</p>
          <BarrasApiladas
            titulo="Observaciones por sub-fase"
            :series="[SERIE_OBSERVACIONES]"
            :filas="filasObservaciones"
            :unidad="['observación', 'observaciones']"
            vacio="Ninguna sub-fase recibió observaciones."
          />
        </template>
      </Card>

      <!-- El desempeño por la nota (2026-10-05, pedido del autor): solo agregados, sin ningún nombre. -->
      <Card class="xl:col-span-2" data-testid="desempeno-estudiantes">
        <template #title><i class="titulo-icono pi pi-graduation-cap" aria-hidden="true" />Desempeño de los estudiantes</template>
        <template #content>
          <p v-if="!desempeno?.evaluaciones" class="text-sm texto-secundario">
            Todavía no hay evaluaciones con nota en este período.
          </p>
          <div v-else class="grid gap-5 md:grid-cols-[12rem_minmax(0,1fr)] md:items-center">
            <dl class="flex flex-col gap-3">
              <div>
                <dt class="text-xs texto-secundario">Promedio</dt>
                <dd class="text-3xl font-extrabold text-surface-900 dark:text-surface-0">
                  {{ promedio }}
                  <span class="text-sm font-semibold texto-secundario">/ 100</span>
                </dd>
              </div>
              <div>
                <dt class="text-xs texto-secundario">Aprueban (60 o más)</dt>
                <dd class="text-lg font-bold text-surface-900 dark:text-surface-0">
                  {{ aprobada != null ? `${Math.round(aprobada * 100)} %` : '—' }}
                  <span class="text-sm font-normal texto-secundario">de {{ desempeno.evaluaciones }} evaluaciones</span>
                </dd>
              </div>
            </dl>
            <BarrasApiladas
              titulo="Evaluaciones por tramo de nota"
              :series="SERIES_DESEMPENO"
              :filas="filasDesempeno"
              :unidad="['evaluación', 'evaluaciones']"
            />
          </div>
          <p class="mt-3 text-xs texto-secundario">
            Cada evaluación es un estudiante en un proyecto. Las notas con nombre siguen viéndolas solo la dirección de
            cada proyecto.
          </p>
        </template>
      </Card>

      <Card class="xl:col-span-2">
        <template #title><i class="titulo-icono pi pi-sitemap" aria-hidden="true" />Avance de las sub-fases</template>
        <template #content>
          <p class="mb-3 text-xs texto-secundario">En qué estado está cada sub-fase en todos los proyectos.</p>
          <BarrasApiladas
            titulo="Sub-fases por estado en todos los proyectos"
            :series="SERIES_ESTADO_FASE"
            :filas="filasSubFases"
            :unidad="['proyecto', 'proyectos']"
            porcentaje
          />
        </template>
      </Card>
    </div>
  </section>
</template>
