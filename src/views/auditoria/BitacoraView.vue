<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import DataTable, { type DataTablePageEvent } from 'primevue/datatable'
import Column from 'primevue/column'
import Button from 'primevue/button'
import Tag from 'primevue/tag'
import Select from 'primevue/select'
import DatePicker from 'primevue/datepicker'
import Message from 'primevue/message'
import InputText from 'primevue/inputtext'
import IconField from 'primevue/iconfield'
import InputIcon from 'primevue/inputicon'
import PageHeader from '@/components/PageHeader.vue'
import EstadoVacio from '@/components/EstadoVacio.vue'
import EsqueletoTabla from '@/components/esqueleto/EsqueletoTabla.vue'
import { useAccionesBitacora, useBitacora } from '@/composables/useAuditoria'
import { useDebounce } from '@/composables/useDebounce'
import { descripcionAccion, etiquetaAccion, severidadAccion, resumirDetalle } from '@/lib/auditoria'
import { formatearFechaHora } from '@/lib/fecha'
import { mensajeError } from '@/lib/errores'

/**
 * Bitácora del sistema. Solo ADMINISTRADOR (guard `soloAdministrador` en la
 * ruta; el backend responde 403 igual).
 *
 * Existe porque registrar no sirve de nada si nadie puede mirar el registro: la
 * tabla `auditoria_log` se escribía desde el primer sprint y **no había forma
 * de leerla** sin entrar a la base. Acá se ve quién hizo qué y cuándo, con el
 * detalle en palabras en vez del JSON crudo.
 *
 * No hay acciones sobre las filas, y es deliberado: una bitácora que se puede
 * editar o borrar desde la aplicación no prueba nada.
 */
const TAMANO = 15
const pagina = ref(0)

/** Lo que se ve en el input (inmediato) vs. lo que dispara la petición (demorado). */
const busqueda = ref('')
const busquedaDemorada = useDebounce(busqueda, 300)
const soloAdministradores = ref(false)
const accion = ref<string | null>(null)
const desde = ref<Date | null>(null)
const hasta = ref<Date | null>(null)

const filtros = computed(() => ({
  q: busquedaDemorada.value,
  soloAdministradores: soloAdministradores.value,
  accion: accion.value,
  desde: desde.value,
  hasta: hasta.value,
}))
const hayFiltros = computed(
  () =>
    busqueda.value.trim() !== '' ||
    soloAdministradores.value ||
    !!accion.value ||
    !!desde.value ||
    !!hasta.value,
)

/**
 * "Todos" / "Solo administradores", con la misma forma que el filtro de estado
 * de la pantalla de Usuarios. Es un desplegable y no una casilla porque nombra
 * las dos opciones: una casilla suelta llamada "solo administradores" deja al
 * lector adivinando qué pasa cuando está apagada.
 */
const AUTORES: { valor: boolean; etiqueta: string }[] = [
  { valor: false, etiqueta: 'Todos los usuarios' },
  { valor: true, etiqueta: 'Solo administradores' },
]

// Filtrar desde una página avanzada dejaría la tabla vacía: el resultado
// filtrado tiene menos páginas y el paginador apuntaría a una que no existe.
watch(filtros, () => {
  pagina.value = 0
})

function limpiarFiltros() {
  busqueda.value = ''
  soloAdministradores.value = false
  accion.value = null
  desde.value = null
  hasta.value = null
}

const query = useBitacora(pagina, filtros, TAMANO)
const acciones = useAccionesBitacora()

/** El catálogo viene del backend: lo que se registre mañana aparece solo. */
const opcionesAccion = computed(() =>
  (acciones.data.value ?? []).map((a) => ({ valor: a, etiqueta: etiquetaAccion(a) })),
)

const filas = computed(() => query.data.value?.content ?? [])
const total = computed(() => query.data.value?.page.totalElements ?? 0)
const primeraFila = computed(() => pagina.value * TAMANO)

function onPagina(evento: DataTablePageEvent) {
  pagina.value = evento.page
}
</script>

<template>
  <PageHeader titulo="Bitácora" subtitulo="Qué pasó en el sistema, quién lo hizo y cuándo" />

  <!--
    Dos filas y no una: son cinco filtros y en una sola línea el buscador queda
    aplastado justo en los anchos intermedios. Arriba, quién; abajo, qué y cuándo.
  -->
  <div class="@container mb-4 flex flex-col gap-3">
    <div class="flex flex-col @md:flex-row gap-3 @md:items-center">
      <IconField class="flex-1 min-w-0">
        <InputIcon class="pi pi-search" />
        <InputText
          v-model="busqueda"
          placeholder="Buscar por quién lo hizo (nombre o correo)"
          fluid
          aria-label="Buscar por autor de la acción"
        />
      </IconField>

      <Select
        v-model="soloAdministradores"
        :options="AUTORES"
        option-label="etiqueta"
        option-value="valor"
        class="@md:w-64"
        aria-label="Filtrar por rol de quien hizo la acción"
      />
    </div>

    <div class="flex flex-col @md:flex-row gap-3 @md:items-center">
      <Select
        v-model="accion"
        :options="opcionesAccion"
        option-label="etiqueta"
        option-value="valor"
        placeholder="Todas las acciones"
        show-clear
        class="@md:w-72"
        aria-label="Filtrar por acción"
      />
      <DatePicker
        v-model="desde"
        date-format="dd/mm/yy"
        placeholder="Desde"
        show-button-bar
        class="@md:w-44"
        :max-date="hasta ?? undefined"
        aria-label="Desde qué fecha"
      />
      <DatePicker
        v-model="hasta"
        date-format="dd/mm/yy"
        placeholder="Hasta"
        show-button-bar
        class="@md:w-44"
        :min-date="desde ?? undefined"
        aria-label="Hasta qué fecha"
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

    <!--
      El filtro mira el rol que la persona tiene HOY, no el que tenía al ejecutar
      la acción: la bitácora guarda el id del autor, no su rol de entonces.
      Decirlo acá evita leer mal el resultado, que es peor que no filtrar.
    -->
    <p v-if="soloAdministradores" class="text-xs text-surface-600 dark:text-surface-400">
      Muestra lo que hicieron quienes <strong>hoy</strong> tienen el rol de administrador, aunque en
      ese momento no lo tuvieran.
    </p>
  </div>

  <EsqueletoTabla v-if="query.isPending.value" :filas="6" />

  <Message v-else-if="query.isError.value" severity="error" class="flex items-center gap-4">
    <span>{{ mensajeError(query.error.value) }}</span>
    <Button size="small" text label="Reintentar" @click="query.refetch()" />
  </Message>

  <EstadoVacio
    v-else-if="!total"
    :icono="hayFiltros ? 'pi pi-search' : 'pi pi-history'"
    :titulo="hayFiltros ? 'Nada coincide con el filtro' : 'La bitácora todavía no tiene entradas'"
    :detalle="
      hayFiltros
        ? undefined
        : 'Se registran las transiciones de fase, el borrado de proyectos y la administración de usuarios.'
    "
    enmarcado
  >
    <Button v-if="hayFiltros" label="Limpiar filtros" text @click="limpiarFiltros" />
  </EstadoVacio>

  <DataTable
    v-else
    :value="filas"
    lazy
    paginator
    :rows="TAMANO"
    :first="primeraFila"
    :total-records="total"
    data-key="id"
    striped-rows
    @page="onPagina"
  >
    <Column header="Cuándo" class="whitespace-nowrap">
      <template #body="{ data }">{{ formatearFechaHora(data.creadoEn) }}</template>
    </Column>

    <Column header="Quién">
      <template #body="{ data }">
        <!-- Sin correo = la cuenta ya no existe. La fila sigue valiendo: el id es
             el rastro, y decirlo es más honesto que mostrar un hueco. -->
        <span v-if="data.usuarioEmail" class="break-all">{{ data.usuarioEmail }}</span>
        <span v-else-if="data.usuarioId" class="text-surface-600 dark:text-surface-400">
          Cuenta eliminada (#{{ data.usuarioId }})
        </span>
        <span v-else class="text-surface-600 dark:text-surface-400">El sistema</span>
      </template>
    </Column>

    <Column header="Acción">
      <template #body="{ data }">
        <Tag :value="etiquetaAccion(data.accion)" :severity="severidadAccion(data.accion)" />
      </template>
    </Column>

    <Column header="Detalle">
      <template #body="{ data }">
        <span class="text-sm">{{ resumirDetalle(data) }}</span>
        <span
          v-if="descripcionAccion(data.accion)"
          class="block text-xs text-surface-600 dark:text-surface-400 mt-0.5"
        >
          {{ descripcionAccion(data.accion) }}
        </span>
      </template>
    </Column>
  </DataTable>
</template>
