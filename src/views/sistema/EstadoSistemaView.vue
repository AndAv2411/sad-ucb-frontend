<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import DataTable, { type DataTablePageEvent } from 'primevue/datatable'
import Column from 'primevue/column'
import Button from 'primevue/button'
import Card from 'primevue/card'
import Tag from 'primevue/tag'
import Select from 'primevue/select'
import DatePicker from 'primevue/datepicker'
import InputText from 'primevue/inputtext'
import IconField from 'primevue/iconfield'
import InputIcon from 'primevue/inputicon'
import PageHeader from '@/components/PageHeader.vue'
import EstadoVacio from '@/components/EstadoVacio.vue'
import ErrorDeCarga from '@/components/ErrorDeCarga.vue'
import EsqueletoTabla from '@/components/esqueleto/EsqueletoTabla.vue'
import { useEstadoSistema, useRegistrosSistema, REFRESCO_ESTADO_MS } from '@/composables/useSistema'
import { useDebounce } from '@/composables/useDebounce'
import { ESTADO_SERVICIO, ORIGEN_REGISTRO, tiempoDesde } from '@/lib/sistema'
import { formatearFechaHora } from '@/lib/fecha'
import type { OrigenRegistro, Servicio } from '@/api/sistema'

/**
 * «Estado del sistema» (backend V66, pedido del panelista del 2026-10-16). Para quien quede a cargo de IT: de un
 * vistazo, si el backend, la base y la IA responden, y los errores técnicos recientes de los tres lados (backend,
 * navegador e IA), cada uno con la referencia que vio el usuario. Solo ADMINISTRADOR.
 *
 * No es la bitácora: la bitácora dice quién hizo qué; esto dice qué falló. Y no reemplaza a los registros completos
 * (Cloud Logging en producción): si están configurados, hay un enlace.
 */
const estado = useEstadoSistema()

const SERVICIOS: { clave: 'backend' | 'baseDeDatos' | 'ia'; titulo: string; icono: string }[] = [
  { clave: 'backend', titulo: 'Backend', icono: 'pi pi-server' },
  { clave: 'baseDeDatos', titulo: 'Base de datos', icono: 'pi pi-database' },
  { clave: 'ia', titulo: 'Servicio de IA', icono: 'pi pi-sparkles' },
]

/** Las fechas de los datos (inicio, compilación) en la zona del usuario; el resto, tal cual. */
const CLAVES_CON_FECHA = new Set(['En marcha desde', 'Compilado'])
function valorDato(clave: string, valor: string): string {
  if (!CLAVES_CON_FECHA.has(clave)) return valor
  const fecha = formatearFechaHora(valor)
  return clave === 'En marcha desde' ? `${fecha} (${tiempoDesde(valor)})` : fecha
}

function servicio(clave: 'backend' | 'baseDeDatos' | 'ia'): Servicio | undefined {
  return estado.data.value?.[clave]
}

const ORIGENES: { valor: OrigenRegistro; etiqueta: string }[] = (Object.keys(ORIGEN_REGISTRO) as OrigenRegistro[]).map(
  (o) => ({ valor: o, etiqueta: ORIGEN_REGISTRO[o].texto }),
)
const errores24h = computed(() =>
  ORIGENES.map((o) => ({ ...o, cantidad: estado.data.value?.errores24h[o.valor] ?? null })),
)

// --- Errores recientes ---------------------------------------------------------------------------------------------

const TAMANO = 15
const pagina = ref(0)
const busqueda = ref('')
const busquedaDemorada = useDebounce(busqueda, 300)
const origen = ref<OrigenRegistro | null>(null)
const desde = ref<Date | null>(null)
const hasta = ref<Date | null>(null)

const filtros = computed(() => ({
  origen: origen.value,
  q: busquedaDemorada.value,
  desde: desde.value,
  hasta: hasta.value,
}))
const hayFiltros = computed(() => busqueda.value.trim() !== '' || !!origen.value || !!desde.value || !!hasta.value)
watch(filtros, () => {
  pagina.value = 0
})

function limpiarFiltros() {
  busqueda.value = ''
  origen.value = null
  desde.value = null
  hasta.value = null
}

/** Al tocar el número de errores de un origen, la lista se filtra por ese origen. */
function verOrigen(o: OrigenRegistro) {
  origen.value = o
}

const registros = useRegistrosSistema(pagina, filtros, TAMANO)
const filas = computed(() => registros.data.value?.content ?? [])
const total = computed(() => registros.data.value?.page.totalElements ?? 0)

function onPagina(evento: DataTablePageEvent) {
  pagina.value = evento.page
}

const desplegadas = ref<Record<number, boolean>>({})
function alternar(id: number) {
  desplegadas.value = { ...desplegadas.value, [id]: !desplegadas.value[id] }
  if (!desplegadas.value[id]) delete desplegadas.value[id]
}

function actualizar() {
  void estado.refetch()
  void registros.refetch()
}
</script>

<template>
  <PageHeader titulo="Estado del sistema" subtitulo="Si los servicios responden y qué falló últimamente">
    <template #acciones>
      <a
        v-if="estado.data.value?.enlaceRegistros"
        :href="estado.data.value.enlaceRegistros"
        target="_blank"
        rel="noopener noreferrer"
        class="p-button p-button-outlined p-button-sm no-underline"
        data-testid="enlace-registros"
      >
        <i class="pi pi-external-link" aria-hidden="true" />
        <span>Registros completos</span>
      </a>
      <Button
        label="Actualizar"
        icon="pi pi-refresh"
        size="small"
        outlined
        :loading="estado.isFetching.value"
        data-testid="actualizar-estado"
        @click="actualizar"
      />
    </template>
  </PageHeader>

  <ErrorDeCarga v-if="estado.isError.value" :consulta="estado" mensaje="No se pudo consultar el estado del sistema." />

  <p v-if="estado.data.value" class="mb-3 text-xs texto-secundario" aria-live="polite">
    Consultado el {{ formatearFechaHora(estado.data.value.consultadoEn) }} · se actualiza solo cada
    {{ REFRESCO_ESTADO_MS / 1000 }} segundos.
  </p>

  <!-- Los tres servicios. -->
  <div class="grid gap-4 md:grid-cols-3 mb-5">
    <Card v-for="s in SERVICIOS" :key="s.clave" class="servicio-sistema" :data-testid="`servicio-${s.clave}`">
      <template #title>
        <div class="flex flex-wrap items-center justify-between gap-2">
          <span><i :class="['titulo-icono', s.icono]" aria-hidden="true" />{{ s.titulo }}</span>
          <Tag
            v-if="servicio(s.clave)"
            :value="ESTADO_SERVICIO[servicio(s.clave)!.estado].texto"
            :icon="ESTADO_SERVICIO[servicio(s.clave)!.estado].icono"
            :severity="ESTADO_SERVICIO[servicio(s.clave)!.estado].severidad"
            data-testid="estado-servicio"
          />
        </div>
      </template>
      <template #content>
        <div v-if="estado.isPending.value" class="text-sm texto-secundario">Consultando…</div>
        <template v-else-if="servicio(s.clave)">
          <p class="text-sm">{{ servicio(s.clave)!.detalle }}</p>
          <p v-if="servicio(s.clave)!.latenciaMs != null" class="mt-1 text-xs texto-secundario">
            Respondió en {{ servicio(s.clave)!.latenciaMs }} ms.
          </p>
          <dl v-if="Object.keys(servicio(s.clave)!.datos).length" class="datos-servicio mt-3">
            <template v-for="(valor, clave) in servicio(s.clave)!.datos" :key="clave">
              <dt class="texto-secundario">{{ clave }}</dt>
              <dd>{{ valorDato(String(clave), valor) }}</dd>
            </template>
          </dl>
          <p v-if="s.clave === 'ia' && estado.data.value?.consultasIa24h != null" class="mt-3 text-xs texto-secundario">
            {{ estado.data.value.consultasIa24h }} consultas respondidas en las últimas 24 horas.
          </p>
        </template>
      </template>
    </Card>
  </div>

  <!-- Errores recientes. -->
  <section aria-labelledby="errores-recientes">
    <div class="flex flex-wrap items-baseline justify-between gap-2 mb-3">
      <h2 id="errores-recientes" class="text-lg font-bold text-surface-900 dark:text-surface-0">Errores recientes</h2>
      <div v-if="estado.data.value && Object.keys(estado.data.value.errores24h).length" class="flex flex-wrap gap-2 text-sm">
        <span class="texto-secundario">Últimas 24 horas:</span>
        <Button
          v-for="o in errores24h"
          :key="o.valor"
          :label="`${o.etiqueta}: ${o.cantidad ?? '—'}`"
          :icon="ORIGEN_REGISTRO[o.valor].icono"
          size="small"
          text
          :severity="o.cantidad ? 'danger' : 'secondary'"
          :aria-label="`Ver los errores de ${o.etiqueta}: ${o.cantidad ?? 0} en las últimas 24 horas`"
          :data-testid="`errores-${o.valor}`"
          @click="verOrigen(o.valor)"
        />
      </div>
    </div>

    <div class="@container mb-4 flex flex-col gap-3">
      <div class="flex flex-col @md:flex-row gap-3 @md:items-center">
        <IconField class="flex-1 min-w-0">
          <InputIcon class="pi pi-search" />
          <InputText
            v-model="busqueda"
            placeholder="Mensaje, ruta o código de referencia"
            fluid
            aria-label="Buscar en los errores o por referencia"
            data-testid="buscar-registros"
          />
        </IconField>
        <Select
          v-model="origen"
          :options="ORIGENES"
          option-label="etiqueta"
          option-value="valor"
          placeholder="Todos los orígenes"
          show-clear
          class="@md:w-64"
          aria-label="Filtrar por origen"
        />
        <DatePicker
          v-model="desde"
          date-format="dd/mm/yy"
          placeholder="Desde"
          show-button-bar
          class="@md:w-40"
          :max-date="hasta ?? undefined"
          aria-label="Desde qué fecha"
        />
        <DatePicker
          v-model="hasta"
          date-format="dd/mm/yy"
          placeholder="Hasta"
          show-button-bar
          class="@md:w-40"
          :min-date="desde ?? undefined"
          aria-label="Hasta qué fecha"
        />
        <Button v-if="hayFiltros" label="Limpiar" icon="pi pi-times" severity="secondary" text @click="limpiarFiltros" />
      </div>
    </div>

    <EsqueletoTabla v-if="registros.isPending.value" :filas="5" />
    <ErrorDeCarga v-else-if="registros.isError.value" :consulta="registros" mensaje="No se pudieron cargar los errores." />
    <EstadoVacio
      v-else-if="!total"
      :icono="hayFiltros ? 'pi pi-search' : 'pi pi-check-circle'"
      :titulo="hayFiltros ? 'Nada coincide con el filtro' : 'No hay errores registrados'"
      :detalle="
        hayFiltros
          ? undefined
          : 'Acá aparecen los errores internos del backend, las fallas de la IA y los errores del navegador de los usuarios.'
      "
      enmarcado
    >
      <Button v-if="hayFiltros" label="Limpiar filtros" text @click="limpiarFiltros" />
    </EstadoVacio>

    <DataTable
      v-else
      v-model:expanded-rows="desplegadas"
      :value="filas"
      lazy
      paginator
      :rows="TAMANO"
      :first="pagina * TAMANO"
      :total-records="total"
      data-key="id"
      striped-rows
      class="text-sm"
      data-testid="tabla-registros"
      @page="onPagina"
    >
      <Column header="Cuándo" class="whitespace-nowrap">
        <template #body="{ data }">
          <div class="flex items-start gap-1">
            <Button
              :icon="desplegadas[data.id] ? 'pi pi-chevron-down' : 'pi pi-chevron-right'"
              text
              rounded
              size="small"
              class="shrink-0 -my-1"
              :aria-expanded="!!desplegadas[data.id]"
              :aria-label="`${desplegadas[data.id] ? 'Plegar' : 'Desplegar'} el detalle del error ${data.referencia ?? data.id}`"
              data-testid="desplegar-registro"
              @click="alternar(data.id)"
            />
            <span class="pt-1">{{ formatearFechaHora(data.creadoEn) }}</span>
          </div>
        </template>
      </Column>
      <Column header="Origen">
        <template #body="{ data }">
          <span class="inline-flex items-center gap-1.5 whitespace-nowrap">
            <i :class="ORIGEN_REGISTRO[data.origen as OrigenRegistro].icono" aria-hidden="true" />
            {{ ORIGEN_REGISTRO[data.origen as OrigenRegistro].texto }}
          </span>
        </template>
      </Column>
      <Column header="Qué pasó">
        <template #body="{ data }">
          <span class="break-words">{{ data.mensaje }}</span>
          <span v-if="data.ruta" class="block text-xs texto-secundario break-all mt-0.5">{{ data.ruta }}</span>
        </template>
      </Column>
      <Column header="Referencia">
        <template #body="{ data }">
          <code v-if="data.referencia" class="referencia-error">{{ data.referencia }}</code>
          <span v-else class="texto-secundario">—</span>
        </template>
      </Column>
      <Column header="Usuario">
        <template #body="{ data }">
          <span v-if="data.usuarioNombre">{{ data.usuarioNombre }}</span>
          <span v-else-if="data.usuarioId" class="texto-secundario">Cuenta #{{ data.usuarioId }}</span>
          <span v-else class="texto-secundario">Sin sesión</span>
        </template>
      </Column>
      <template #expansion="{ data }">
        <div class="flex flex-col gap-2 py-1" data-testid="detalle-registro">
          <p v-if="data.estadoHttp" class="text-xs texto-secundario">Respuesta HTTP {{ data.estadoHttp }}.</p>
          <p v-if="data.navegador" class="text-xs texto-secundario break-all">Navegador: {{ data.navegador }}</p>
          <pre v-if="data.detalle" class="detalle-registro">{{ data.detalle }}</pre>
          <p v-else class="text-xs texto-secundario">Sin más detalle.</p>
        </div>
      </template>
    </DataTable>
    <p class="mt-3 text-xs texto-secundario">
      Se guardan unos 30 días. Las trazas del navegador vienen del código ya compilado: ubican la pantalla y el tipo de
      error, no la línea del código fuente.
    </p>
  </section>
</template>
