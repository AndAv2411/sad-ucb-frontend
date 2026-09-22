<script setup lang="ts">
import { computed, reactive, ref } from 'vue'
import Button from 'primevue/button'
import Select from 'primevue/select'
import InputText from 'primevue/inputtext'
import Message from 'primevue/message'
import DataTable, { type DataTablePageEvent } from 'primevue/datatable'
import Column from 'primevue/column'
import Checkbox from 'primevue/checkbox'
import {
  usePoblacion,
  useVistaPreviaPoblacion,
  useImportarPoblacion,
  useGuardarPartidasEspecificas,
} from '@/composables/useMuestreo'
import {
  etiquetaColumna,
  filaHeaderDesdeCabecera,
  motivoMapeoInvalido,
  totalColumnas,
  columnaParaApi,
  SIN_COLUMNA,
  type FilaPreview,
} from '@/lib/muestreo'
import { nombrePoblacionSchema } from '@/schemas/muestreo'
import { mensajeError, mostrarError } from '@/lib/errores'
import type { HojaExcel, ResumenImportacion } from '@/api/muestreo'
import { toastExito } from '@/lib/toast'
import { formatearMonto } from '@/lib/formato'

/**
 * Paso A del muestreo (4.2): cargar la población desde un Excel y marcar las
 * partidas específicas.
 *
 * **Por qué hay un paso de mapeo y no una subida directa.** Los Excel de
 * cuentas por cobrar reales no tienen un formato fijo: la cabecera puede estar
 * en la fila 3 tras un membrete, y las columnas en cualquier orden. Así que
 * primero se pide una vista previa cruda —que **no persiste nada**— y el
 * usuario dice dónde está la cabecera y qué es cada columna.
 *
 * Importar es **reemplazo completo**: borra la población anterior, las partidas
 * específicas y cualquier muestra ya calculada. Por eso se avisa antes.
 *
 * **Hoja** (2026-09-22): si el libro tiene más de una hoja visible, se elige en
 * cuál está la población. Hasta esa fecha el backend leía siempre la primera, y
 * un Excel con una carátula delante se importaba mal sin ningún aviso.
 */
const props = defineProps<{ faseId: number; bloqueado?: boolean }>()

const soloLectura = computed(() => props.bloqueado === true)

const pagina = ref(0)
const poblacion = usePoblacion(
  () => props.faseId,
  () => pagina.value,
)
const vistaPrevia = useVistaPreviaPoblacion(() => props.faseId)
const importar = useImportarPoblacion(() => props.faseId)
const guardarPartidas = useGuardarPartidasEspecificas(() => props.faseId)

const hayPoblacion = computed(() => (poblacion.data.value?.totalElementos ?? 0) > 0)

// --- Carga y mapeo ----------------------------------------------------------

const inputArchivo = ref<HTMLInputElement | null>(null)
const archivo = ref<File | null>(null)
const filas = ref<FilaPreview[]>([])
/** Las hojas visibles del libro y la que se está previsualizando. */
const hojas = ref<HojaExcel[]>([])
const hoja = ref<number | null>(null)
const errorArchivo = ref('')

const mapeo = reactive({
  filaCabecera: null as number | null,
  colNumeroFila: null as number | null,
  colCodigo: null as number | null,
  colCliente: null as number | null,
  colSaldo: null as number | null,
})
const nombrePoblacion = ref('')

const OPCIONES_FILA = computed(() =>
  filas.value.map((f) => ({
    valor: f.numeroFilaExcel,
    etiqueta: `Fila ${f.numeroFilaExcel} — ${f.celdas.filter(Boolean).slice(0, 4).join(' · ') || '(vacía)'}`,
  })),
)

const cabecera = computed(() => filas.value.find((f) => f.numeroFilaExcel === mapeo.filaCabecera))

const OPCIONES_COLUMNA = computed(() =>
  Array.from({ length: totalColumnas(filas.value) }, (_, i) => ({
    valor: i,
    etiqueta: etiquetaColumna(i, cabecera.value),
  })),
)

/**
 * Qué ofrece cada desplegable (2026-09-22). Los Excel reales no siempre traen
 * número, código o cliente, así que esos tres tienen una opción para decirlo;
 * el saldo no, porque sin saldo no hay muestreo monetario.
 */
const CAMPOS_COLUMNA = computed(() => [
  {
    clave: 'colNumeroFila' as const,
    etiqueta: 'Columna: N° de registro',
    opciones: [
      { valor: SIN_COLUMNA, etiqueta: 'Numerar automáticamente (n.º de fila del Excel)' },
      ...OPCIONES_COLUMNA.value,
    ],
  },
  {
    clave: 'colCodigo' as const,
    etiqueta: 'Columna: código',
    opciones: [{ valor: SIN_COLUMNA, etiqueta: '(no tiene)' }, ...OPCIONES_COLUMNA.value],
  },
  {
    clave: 'colCliente' as const,
    etiqueta: 'Columna: cliente',
    opciones: [{ valor: SIN_COLUMNA, etiqueta: '(no tiene)' }, ...OPCIONES_COLUMNA.value],
  },
  { clave: 'colSaldo' as const, etiqueta: 'Columna: saldo', opciones: OPCIONES_COLUMNA.value },
])

/** Lo que dejó afuera la última importación. Se muestra hasta la próxima. */
const ultimaImportacion = ref<ResumenImportacion | null>(null)

/** Hasta cuántos clientes omitidos se listan por nombre; el resto se cuenta. */
const MAX_OMITIDAS_LISTADAS = 10

const hayAvisosImportacion = computed(() => {
  const r = ultimaImportacion.value
  return (
    !!r &&
    (r.omitidasSinSaldo.length > 0 ||
      r.filasNoDatos.length > 0 ||
      r.saldosNegativos > 0 ||
      r.saldosEnCero > 0)
  )
})

const motivoInvalido = computed(() => {
  if (!archivo.value) return 'Elige un archivo .xlsx.'
  if (mapeo.filaCabecera == null) return 'Indica en qué fila está la cabecera.'
  return motivoMapeoInvalido(mapeo)
})

async function onArchivoElegido(evento: Event) {
  const input = evento.target as HTMLInputElement
  const elegido = input.files?.[0]
  input.value = ''
  if (!elegido) return

  errorArchivo.value = ''
  filas.value = []
  // El backend solo acepta .xlsx; comprobarlo acá evita subir el archivo entero
  // para recibir un 400.
  if (!elegido.name.toLowerCase().endsWith('.xlsx')) {
    errorArchivo.value = 'El archivo debe ser un Excel .xlsx.'
    return
  }
  archivo.value = elegido
  nombrePoblacion.value = elegido.name.replace(/\.xlsx$/i, '')
  ultimaImportacion.value = null
  hojas.value = []
  hoja.value = null

  try {
    await previsualizar(null)
  } catch (e) {
    errorArchivo.value = mensajeError(e)
    archivo.value = null
  }
}

/**
 * Pide la vista previa de una hoja (`null` = la que elija el backend, la
 * primera visible) y reinicia el mapeo: las columnas de otra hoja son otras, y
 * dejar las anteriores elegidas importaría la hoja nueva con el mapeo de la vieja.
 */
async function previsualizar(indice: number | null) {
  if (!archivo.value) return
  const vista = await vistaPrevia.mutateAsync({ archivo: archivo.value, hoja: indice })
  hojas.value = vista.hojas
  hoja.value = vista.hoja
  filas.value = vista.filas
  mapeo.colNumeroFila = null
  mapeo.colCodigo = null
  mapeo.colCliente = null
  mapeo.colSaldo = null
  // Suposición razonable, editable: la primera fila con varias celdas con
  // texto suele ser la cabecera.
  const probable = filas.value.find((f) => f.celdas.filter((c) => c.trim()).length >= 3)
  mapeo.filaCabecera = probable?.numeroFilaExcel ?? filas.value[0]?.numeroFilaExcel ?? null
}

const OPCIONES_HOJA = computed(() => hojas.value.map((h) => ({ valor: h.indice, etiqueta: h.nombre })))

async function onCambiarHoja(indice: number) {
  errorArchivo.value = ''
  try {
    await previsualizar(indice)
  } catch (e) {
    errorArchivo.value = mensajeError(e)
  }
}

/**
 * El nombre se prellena con el del archivo, que puede ser larguísimo — la
 * columna es `VARCHAR(150)`. Se valida acá porque el error tiene que salir
 * junto al campo y no como un toast después de subir el Excel entero.
 */
const errorNombre = computed(() => {
  const r = nombrePoblacionSchema.safeParse(nombrePoblacion.value)
  return r.success ? '' : r.error.issues[0]!.message
})

async function onImportar() {
  if (motivoInvalido.value || errorNombre.value || !archivo.value) return
  try {
    const resumen = await importar.mutateAsync({
      archivo: archivo.value,
      filaHeader: filaHeaderDesdeCabecera(mapeo.filaCabecera!),
      colNumeroFila: columnaParaApi(mapeo.colNumeroFila!),
      colCodigo: columnaParaApi(mapeo.colCodigo!),
      colCliente: columnaParaApi(mapeo.colCliente!),
      colSaldo: mapeo.colSaldo!,
      nombrePoblacion: nombrePoblacion.value.trim() || null,
      hoja: hoja.value,
    })
    ultimaImportacion.value = resumen
    filas.value = []
    hojas.value = []
    hoja.value = null
    archivo.value = null
    pagina.value = 0
    toastExito(`${resumen.totalRegistrosPoblacion ?? 0} registros importados.`, 'Población cargada')
  } catch (e) {
    errorArchivo.value = mensajeError(e)
  }
}

// --- Partidas específicas ---------------------------------------------------

/**
 * Ids marcados. Se guarda el conjunto **entero** porque el endpoint es de
 * reemplazo: mandar solo lo que cambió desmarcaría todo lo demás. Como la tabla
 * está paginada, hay que acumular los de otras páginas — de ahí que se siembre
 * con lo que ya venía marcado del servidor.
 */
const seleccionados = ref<Set<number>>(new Set())
const sincronizado = ref(false)

const elementos = computed(() => poblacion.data.value?.elementos ?? [])

// Al llegar la primera página se toma como base lo ya seleccionado en el
// servidor; después manda lo que el usuario vaya marcando.
const marcadosDelServidor = computed(() =>
  elementos.value.filter((e) => e.seleccionado).map((e) => e.id),
)

function estaMarcado(id: number): boolean {
  if (!sincronizado.value) return marcadosDelServidor.value.includes(id)
  return seleccionados.value.has(id)
}

function alternar(id: number) {
  if (!sincronizado.value) {
    seleccionados.value = new Set(marcadosDelServidor.value)
    sincronizado.value = true
  }
  const copia = new Set(seleccionados.value)
  if (copia.has(id)) copia.delete(id)
  else copia.add(id)
  seleccionados.value = copia
}

async function onGuardarPartidas() {
  try {
    await guardarPartidas.mutateAsync([...seleccionados.value])
    sincronizado.value = false
    toastExito('Se guardaron las partidas específicas.', 'Muestreo')
  } catch (e) {
    mostrarError(e)
  }
}

function onPagina(evento: DataTablePageEvent) {
  pagina.value = evento.page
}

const claseLabel = 'text-sm font-medium text-surface-900 dark:text-surface-100'
</script>

<template>
  <div class="flex flex-col gap-5">
    <!-- ---------- Estado actual de la población ---------- -->
    <div
      v-if="hayPoblacion"
      class="rounded-lg bg-surface-100 dark:bg-surface-800 p-3 flex flex-wrap gap-x-6 gap-y-1 text-sm"
    >
      <span>
        <span class="text-surface-600 dark:text-surface-400">Población:</span>
        <strong> {{ poblacion.data.value?.poblacionNombre ?? '—' }}</strong>
      </span>
      <span>
        <span class="text-surface-600 dark:text-surface-400">Registros:</span>
        <strong class="tabular-nums">
          {{ poblacion.data.value?.totalRegistrosPoblacion ?? 0 }}</strong
        >
      </span>
      <span>
        <span class="text-surface-600 dark:text-surface-400">Monto total:</span>
        <strong class="tabular-nums">
          {{ formatearMonto(poblacion.data.value?.totalMontoPoblacion ?? 0) }}</strong
        >
      </span>
    </div>

    <!-- ---------- Carga del Excel ---------- -->
    <section v-if="!soloLectura" class="flex flex-col gap-3">
      <div class="flex flex-wrap items-center gap-3">
        <input
          ref="inputArchivo"
          type="file"
          class="hidden"
          accept=".xlsx"
          @change="onArchivoElegido"
        />
        <Button
          :label="hayPoblacion ? 'Reemplazar población' : 'Cargar población (.xlsx)'"
          icon="pi pi-upload"
          size="small"
          :loading="vistaPrevia.isPending.value"
          @click="inputArchivo?.click()"
        />
        <span v-if="archivo" class="text-sm text-surface-600 dark:text-surface-400">{{ archivo.name }}</span>
      </div>

      <Message v-if="errorArchivo" severity="error" size="small" @close="errorArchivo = ''">
        {{ errorArchivo }}
      </Message>

      <!-- Lo que la última importación dejó afuera o no entra al sorteo. No se guarda en el
           servidor: es la única vez que se puede ver, así que se queda hasta la próxima carga. -->
      <Message
        v-if="hayAvisosImportacion && ultimaImportacion"
        severity="warn"
        size="small"
        @close="ultimaImportacion = null"
      >
        <p class="font-medium">Revisa lo que no se importó o no entra a la muestra:</p>
        <ul class="list-disc pl-5 mt-1 flex flex-col gap-0.5">
          <li v-if="ultimaImportacion.omitidasSinSaldo.length">
            {{ ultimaImportacion.omitidasSinSaldo.length }}
            {{ ultimaImportacion.omitidasSinSaldo.length === 1 ? 'cliente sin saldo no se importó' : 'clientes sin saldo no se importaron' }}:
            <template
              v-for="(o, i) in ultimaImportacion.omitidasSinSaldo.slice(0, MAX_OMITIDAS_LISTADAS)"
              :key="o.filaExcel"
              >{{ i ? ', ' : '' }}{{ o.cliente ?? 'sin nombre' }} (fila {{ o.filaExcel }})</template
            ><template v-if="ultimaImportacion.omitidasSinSaldo.length > MAX_OMITIDAS_LISTADAS">
              y {{ ultimaImportacion.omitidasSinSaldo.length - MAX_OMITIDAS_LISTADAS }} más</template
            >.
          </li>
          <li v-if="ultimaImportacion.filasNoDatos.length">
            Se saltaron {{ ultimaImportacion.filasNoDatos.length === 1 ? 'la fila' : 'las filas' }}
            {{ ultimaImportacion.filasNoDatos.join(', ') }}: no identifican a ningún cliente (suelen ser
            totales o subtotales).
          </li>
          <li v-if="ultimaImportacion.saldosNegativos || ultimaImportacion.saldosEnCero">
            <template v-if="ultimaImportacion.saldosNegativos"
              >{{ ultimaImportacion.saldosNegativos }}
              {{ ultimaImportacion.saldosNegativos === 1 ? 'saldo negativo' : 'saldos negativos' }}</template
            ><template v-if="ultimaImportacion.saldosNegativos && ultimaImportacion.saldosEnCero">
              y </template
            ><template v-if="ultimaImportacion.saldosEnCero"
              >{{ ultimaImportacion.saldosEnCero }}
              {{ ultimaImportacion.saldosEnCero === 1 ? 'saldo en cero' : 'saldos en cero' }}</template
            >: suman al total de la población, pero no entran a la muestra, ni por sorteo ni como partida
            específica. Un saldo negativo en cuentas por cobrar es un saldo acreedor: si hay que
            revisarlo, se hace aparte.
          </li>
        </ul>
      </Message>

      <Message
        v-if="hayPoblacion && !filas.length"
        severity="secondary"
        size="small"
        :closable="false"
      >
        Cargar un archivo nuevo <strong>reemplaza</strong> la población actual, las partidas
        específicas y la muestra ya calculada.
      </Message>
    </section>

    <!-- ---------- Vista previa + mapeo ---------- -->
    <section v-if="filas.length" class="flex flex-col gap-4">
      <div>
        <h3 :class="claseLabel">Vista previa del archivo</h3>
        <p class="text-xs text-surface-600 dark:text-surface-400 mt-0.5">
          Todavía no se importó nada. Indica dónde está la cabecera y qué significa cada columna.
        </p>
      </div>

      <!-- Solo con más de una hoja: con una sola no hay nada que elegir. -->
      <div v-if="hojas.length > 1" class="flex flex-col gap-1.5 sm:max-w-sm">
        <label for="hojaPoblacion" :class="claseLabel">Hoja</label>
        <Select
          input-id="hojaPoblacion"
          :model-value="hoja"
          :options="OPCIONES_HOJA"
          option-label="etiqueta"
          option-value="valor"
          :loading="vistaPrevia.isPending.value"
          :disabled="vistaPrevia.isPending.value"
          fluid
          @update:model-value="onCambiarHoja"
        />
        <p class="text-xs text-surface-600 dark:text-surface-400">
          El archivo tiene {{ hojas.length }} hojas. Elige la que tiene la población; cambiarla
          vuelve a pedir el mapeo de columnas.
        </p>
      </div>

      <div class="overflow-x-auto border border-surface-200 dark:border-surface-700 rounded-lg">
        <table class="text-xs w-full">
          <tbody>
            <tr
              v-for="f in filas"
              :key="f.numeroFilaExcel"
              :class="
                f.numeroFilaExcel === mapeo.filaCabecera
                  ? 'bg-primary-50 dark:bg-primary-950/40 font-medium'
                  : ''
              "
            >
              <td
                class="px-2 py-1 text-surface-600 dark:text-surface-400 tabular-nums border-r border-surface-200 dark:border-surface-700"
              >
                {{ f.numeroFilaExcel }}
              </td>
              <!-- clave-por-posicion: son las celdas de una fila de la planilla.
                   La identidad de una celda *es* su columna, y la vista previa
                   es de solo lectura: no se agrega ni se quita ninguna. -->
              <td v-for="(celda, i) in f.celdas" :key="i" class="px-2 py-1 whitespace-nowrap">
                {{ celda }}
              </td>
            </tr>
          </tbody>
        </table>
      </div>

      <div class="grid gap-4 sm:grid-cols-2">
        <div class="flex flex-col gap-1.5">
          <label for="filaCabecera" :class="claseLabel">Fila de la cabecera</label>
          <Select
            input-id="filaCabecera"
            v-model="mapeo.filaCabecera"
            :options="OPCIONES_FILA"
            option-label="etiqueta"
            option-value="valor"
            fluid
          />
          <p class="text-xs text-surface-600 dark:text-surface-400">Los datos empiezan en la fila siguiente.</p>
        </div>

        <div class="flex flex-col gap-1.5">
          <label for="nombrePoblacion" :class="claseLabel">Nombre de la población</label>
          <InputText
            id="nombrePoblacion"
            v-model="nombrePoblacion"
            fluid
            :invalid="!!errorNombre"
          />
          <Message v-if="errorNombre" severity="error" size="small" variant="simple">
            {{ errorNombre }}
          </Message>
        </div>

        <div v-for="campo in CAMPOS_COLUMNA" :key="campo.clave" class="flex flex-col gap-1.5">
          <label :for="campo.clave" :class="claseLabel">{{ campo.etiqueta }}</label>
          <Select
            :input-id="campo.clave"
            v-model="mapeo[campo.clave]"
            :options="campo.opciones"
            option-label="etiqueta"
            option-value="valor"
            placeholder="Elegir"
            fluid
          />
        </div>
      </div>

      <div class="flex flex-wrap items-center justify-end gap-3">
        <span v-if="motivoInvalido" class="text-xs text-surface-600 dark:text-surface-400">{{ motivoInvalido }}</span>
        <Button label="Cancelar" text size="small" @click="filas = []" />
        <Button
          label="Importar población"
          icon="pi pi-check"
          size="small"
          :disabled="!!motivoInvalido"
          :loading="importar.isPending.value"
          @click="onImportar"
        />
      </div>
    </section>

    <!-- ---------- Población cargada + partidas específicas ---------- -->
    <section v-if="hayPoblacion" class="flex flex-col gap-3">
      <div class="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h3 :class="claseLabel">Partidas específicas</h3>
          <p class="text-xs text-surface-600 dark:text-surface-400 mt-0.5">
            Marca los saldos que quieras incluir sí o sí, por anómalos o por su tamaño.
          </p>
        </div>
        <div class="flex items-center gap-2">
          <Button
            label="Candidatos IA"
            icon="pi pi-sparkles"
            size="small"
            outlined
            disabled
            v-tooltip.top="'Disponible próximamente'"
          />
          <Button
            v-if="!soloLectura"
            label="Guardar selección"
            icon="pi pi-save"
            size="small"
            :disabled="!sincronizado"
            :loading="guardarPartidas.isPending.value"
            @click="onGuardarPartidas"
          />
        </div>
      </div>

      <DataTable
        :value="elementos"
        lazy
        paginator
        :rows="20"
        :first="pagina * 20"
        :total-records="poblacion.data.value?.totalElementos ?? 0"
        :loading="poblacion.isFetching.value"
        data-key="id"
        class="text-sm"
        @page="onPagina"
      >
        <Column header="" class="w-12">
          <template #body="{ data }">
            <Checkbox
              :model-value="estaMarcado(data.id)"
              binary
              :disabled="soloLectura"
              :aria-label="`Marcar el registro ${data.numeroFila ?? data.id} como partida específica`"
              @update:model-value="alternar(data.id)"
            />
          </template>
        </Column>
        <Column field="numeroFila" header="N°" class="w-20" />
        <Column field="codigo" header="Código" class="w-32" />
        <Column field="cliente" header="Cliente" />
        <Column header="Saldo" class="w-40">
          <template #body="{ data }">
            <span class="tabular-nums">{{ formatearMonto(data.saldo ?? 0) }}</span>
          </template>
        </Column>
      </DataTable>
    </section>

    <p v-else-if="!filas.length" class="text-sm text-surface-600 dark:text-surface-400 py-2">
      Todavía no se cargó ninguna población.
    </p>
  </div>
</template>
