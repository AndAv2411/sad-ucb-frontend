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
  type FilaPreview,
} from '@/lib/muestreo'
import { nombrePoblacionSchema } from '@/schemas/muestreo'
import { mensajeError, mostrarError } from '@/lib/errores'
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

  try {
    filas.value = await vistaPrevia.mutateAsync(elegido)
    // Suposición razonable, editable: la primera fila con varias celdas con
    // texto suele ser la cabecera.
    const probable = filas.value.find((f) => f.celdas.filter((c) => c.trim()).length >= 3)
    mapeo.filaCabecera = probable?.numeroFilaExcel ?? filas.value[0]?.numeroFilaExcel ?? null
  } catch (e) {
    errorArchivo.value = mensajeError(e)
    archivo.value = null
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
      colNumeroFila: mapeo.colNumeroFila!,
      colCodigo: mapeo.colCodigo!,
      colCliente: mapeo.colCliente!,
      colSaldo: mapeo.colSaldo!,
      nombrePoblacion: nombrePoblacion.value.trim() || null,
    })
    filas.value = []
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

        <div
          v-for="campo in [
            { clave: 'colNumeroFila', etiqueta: 'Columna: N° de registro' },
            { clave: 'colCodigo', etiqueta: 'Columna: código' },
            { clave: 'colCliente', etiqueta: 'Columna: cliente' },
            { clave: 'colSaldo', etiqueta: 'Columna: saldo' },
          ]"
          :key="campo.clave"
          class="flex flex-col gap-1.5"
        >
          <label :for="campo.clave" :class="claseLabel">{{ campo.etiqueta }}</label>
          <Select
            :input-id="campo.clave"
            v-model="mapeo[campo.clave as keyof typeof mapeo]"
            :options="OPCIONES_COLUMNA"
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
            v-tooltip.top="'Todavía no disponible: el backend aún no tiene los endpoints de IA'"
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
