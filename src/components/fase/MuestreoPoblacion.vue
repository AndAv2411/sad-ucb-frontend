<script setup lang="ts">
import { computed, onBeforeUnmount, reactive, ref } from 'vue'
import Button from 'primevue/button'
import Select from 'primevue/select'
import InputText from 'primevue/inputtext'
import Message from 'primevue/message'
import DataTable, { type DataTablePageEvent } from 'primevue/datatable'
import Column from 'primevue/column'
import Checkbox from 'primevue/checkbox'
import {
  useGuardarPartidasEspecificas,
  useImportarPoblacion,
  useObservaciones,
  usePoblacion,
  useVistaPreviaPoblacion,
} from '@/composables/useMuestreo'
import {
  SIN_COLUMNA,
  columnaParaApi,
  etiquetaColumna,
  filaHeaderDesdeCabecera,
  motivoMapeoInvalido,
  totalColumnas,
  columnasDeLaPoblacion,
  formatearCelda,
  type FilaPreview,
} from '@/lib/muestreo'
import { nombrePoblacionSchema } from '@/schemas/muestreo'
import { mensajeError, mostrarError } from '@/lib/errores'
import { descargarObservaciones, type HojaExcel, type ResumenImportacion } from '@/api/muestreo'
import { toastExito } from '@/lib/toast'
import {
  descartarBorradorPoblacion,
  guardarBorradorPoblacion,
  leerBorradorPoblacion,
} from '@/lib/borradoresPoblacion'
import { formatearMonto } from '@/lib/formato'

/**
 * Paso 1 de un muestreo (4.2): importar la población desde un Excel y marcar las partidas
 * específicas.
 *
 * **Mapeo antes de importar.** Los Excel reales no tienen un formato fijo —la cabecera puede estar
 * en la fila 7 tras un membrete, las columnas en cualquier orden—, así que primero se pide una vista
 * previa que no guarda nada y el usuario dice dónde está la cabecera y qué es cada columna.
 *
 * **Importación simple** (2026-09-30, pedido de auditoría): las cuatro columnas son opcionales,
 * también el saldo —no todos los registros lo tienen—. Un registro sin saldo se importa y puede
 * salir sorteado. Los registros se numeran 1..N en el orden del archivo: ese es el número de
 * registro del sorteo, como en IDEA.
 *
 * **Observaciones.** Lo que conviene mirar antes de sortear se resume acá en recuentos, y el
 * detalle registro por registro se descarga en un .txt: auditoría prefirió un archivo a una lista
 * larga en pantalla.
 */
const props = defineProps<{ faseId: number; muestreoId: number; bloqueado?: boolean }>()

const soloLectura = computed(() => props.bloqueado === true)

const pagina = ref(0)
const poblacion = usePoblacion(
  () => props.muestreoId,
  () => pagina.value,
)
const vistaPrevia = useVistaPreviaPoblacion(() => props.faseId)
const importar = useImportarPoblacion(() => props.muestreoId)
const guardarPartidas = useGuardarPartidasEspecificas(() => props.muestreoId)

const hayPoblacion = computed(() => (poblacion.data.value?.totalElementos ?? 0) > 0)
const observaciones = useObservaciones(() => props.muestreoId, hayPoblacion)

// --- Carga y mapeo ------------------------------------------------------------------------------

const inputArchivo = ref<HTMLInputElement | null>(null)
const archivo = ref<File | null>(null)
const filas = ref<FilaPreview[]>([])
const hojas = ref<HojaExcel[]>([])
const hoja = ref<number | null>(null)
const errorArchivo = ref('')

/** La vista previa viene por tandas de 30 filas y se acumulan (una cabecera puede estar lejos). */
const hastaFila = ref(0)
const totalFilas = ref(0)
const hayMasFilas = computed(() => hastaFila.value < totalFilas.value)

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

/** Cada campo tiene su "no tiene": el Excel puede no traerlo. También el saldo, desde el 2026-09-30. */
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
    etiqueta: 'Columna: descripción (cliente, artículo, nombre…)',
    opciones: [{ valor: SIN_COLUMNA, etiqueta: '(no tiene)' }, ...OPCIONES_COLUMNA.value],
  },
  {
    clave: 'colSaldo' as const,
    etiqueta: 'Columna: importe (saldo, valor, monto…)',
    opciones: [{ valor: SIN_COLUMNA, etiqueta: '(no tiene)' }, ...OPCIONES_COLUMNA.value],
  },
])

/** Lo que se supo al importar. No se guarda: se muestra hasta la próxima carga. */
const ultimaImportacion = ref<ResumenImportacion | null>(null)

const hayAvisosImportacion = computed(() => {
  const r = ultimaImportacion.value
  return (
    !!r &&
    (r.sinSaldo > 0 ||
      r.filasNoDatos.length > 0 ||
      r.saldosNegativos > 0 ||
      r.saldosEnCero > 0 ||
      r.filasTotales.length > 0 ||
      r.filasOcultas.length > 0 ||
      r.valoresRecortados > 0 ||
      r.celdasCompletadas > 0)
  )
})

// --- Carga a medio hacer -------------------------------------------------------------------------

/**
 * Si se había empezado a cargar un Excel en este muestreo y se cambió a otro (u otro paso, u otra sub-fase), la carga
 * se retoma como se dejó. Se guarda al desmontar, no se importa sola: ver `lib/borradoresPoblacion`.
 */
const retomada = ref(false)
const borrador = leerBorradorPoblacion(props.muestreoId)
if (borrador) {
  archivo.value = borrador.archivo
  filas.value = borrador.filas
  hojas.value = borrador.hojas
  hoja.value = borrador.hoja
  hastaFila.value = borrador.hastaFila
  totalFilas.value = borrador.totalFilas
  Object.assign(mapeo, borrador.mapeo)
  nombrePoblacion.value = borrador.nombrePoblacion
  retomada.value = true
}

onBeforeUnmount(() => {
  if (archivo.value && filas.value.length) {
    guardarBorradorPoblacion(props.muestreoId, {
      archivo: archivo.value,
      filas: filas.value,
      hojas: hojas.value,
      hoja: hoja.value,
      hastaFila: hastaFila.value,
      totalFilas: totalFilas.value,
      mapeo: { ...mapeo },
      nombrePoblacion: nombrePoblacion.value,
    })
  } else {
    descartarBorradorPoblacion(props.muestreoId)
  }
})

/** Deja el paso como si no se hubiera elegido archivo: lo que hay importado no se toca. */
function descartarCarga() {
  archivo.value = null
  filas.value = []
  hojas.value = []
  hoja.value = null
  hastaFila.value = 0
  totalFilas.value = 0
  retomada.value = false
  errorArchivo.value = ''
  descartarBorradorPoblacion(props.muestreoId)
}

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
  if (!/\.(xls[xm]|csv)$/i.test(elegido.name)) {
    errorArchivo.value =
      'El archivo debe ser un Excel .xlsx o .xlsm, o un CSV. Si es un .xls de Excel 97-2003, ábrelo en Excel y guárdalo como .xlsx.'
    return
  }
  archivo.value = elegido
  retomada.value = false
  nombrePoblacion.value = elegido.name.replace(/\.(xls[xm]|csv)$/i, '')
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

/** Vista previa de una hoja; reinicia el mapeo, porque las columnas de otra hoja son otras. */
async function previsualizar(indice: number | null) {
  if (!archivo.value) return
  const vista = await vistaPrevia.mutateAsync({ archivo: archivo.value, hoja: indice })
  hojas.value = vista.hojas
  hoja.value = vista.hoja
  filas.value = vista.filas
  hastaFila.value = vista.hastaFila
  totalFilas.value = vista.totalFilas
  mapeo.colNumeroFila = null
  mapeo.colCodigo = null
  mapeo.colCliente = null
  mapeo.colSaldo = null
  // Suposición razonable, editable: la primera fila con varias celdas con texto suele ser la cabecera.
  const probable = filas.value.find((f) => f.celdas.filter((c) => c.trim()).length >= 3)
  mapeo.filaCabecera = probable?.numeroFilaExcel ?? filas.value[0]?.numeroFilaExcel ?? null
}

/** La tanda siguiente, agregada: el desplegable de la cabecera sigue ofreciendo las de antes. */
async function cargarMasFilas() {
  if (!archivo.value || !hayMasFilas.value) return
  errorArchivo.value = ''
  try {
    const vista = await vistaPrevia.mutateAsync({
      archivo: archivo.value,
      hoja: hoja.value,
      desdeFila: hastaFila.value + 1,
    })
    filas.value = [...filas.value, ...vista.filas]
    hastaFila.value = Math.max(hastaFila.value, vista.hastaFila)
    totalFilas.value = vista.totalFilas
  } catch (e) {
    errorArchivo.value = mensajeError(e)
  }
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
      colSaldo: columnaParaApi(mapeo.colSaldo!),
      nombrePoblacion: nombrePoblacion.value.trim() || null,
      hoja: hoja.value,
    })
    ultimaImportacion.value = resumen
    filas.value = []
    hojas.value = []
    hoja.value = null
    hastaFila.value = 0
    totalFilas.value = 0
    archivo.value = null
    retomada.value = false
    descartarBorradorPoblacion(props.muestreoId)
    pagina.value = 0
    sincronizado.value = false
    toastExito(`${resumen.totalRegistrosPoblacion ?? 0} registros importados.`, 'Población cargada')
  } catch (e) {
    errorArchivo.value = mensajeError(e)
  }
}

// --- Partidas específicas -----------------------------------------------------------------------

/**
 * Ids marcados. Se guarda el conjunto entero porque el endpoint es de reemplazo; como la tabla está
 * paginada, se siembra con lo que ya venía marcado del servidor.
 */
const seleccionados = ref<Set<number>>(new Set())
const sincronizado = ref(false)

const elementos = computed(() => poblacion.data.value?.elementos ?? [])
/**
 * «Saldo total» en una población anterior a V42; «Valor total: total» con el nombre del Excel; nada si la población no
 * tiene columna de importe (un muestreo de atributos): un «0,00» ahí diría algo que el Excel no dice.
 */
const tituloTotal = computed(() => {
  const etiquetas = poblacion.data.value?.etiquetas
  if (!etiquetas) return 'Saldo total'
  return etiquetas.importe ? `Total de «${etiquetas.importe}»` : null
})
const columnasTabla = computed(() =>
  columnasDeLaPoblacion(poblacion.data.value?.columnas, poblacion.data.value?.etiquetas),
)
const marcadosDelServidor = computed(() => elementos.value.filter((e) => e.seleccionado).map((e) => e.id))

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
    toastExito('Se guardaron las partidas específicas. No entran al sorteo.', 'Muestreo')
  } catch (e) {
    mostrarError(e)
  }
}

function onPagina(evento: DataTablePageEvent) {
  pagina.value = evento.page
}

// --- Observaciones ------------------------------------------------------------------------------

const gruposConAlgo = computed(() => (observaciones.data.value?.grupos ?? []).filter((g) => g.cantidad > 0))
const descargando = ref(false)

async function onDescargarObservaciones() {
  descargando.value = true
  try {
    await descargarObservaciones(props.muestreoId, poblacion.data.value?.poblacionNombre ?? 'poblacion')
  } catch (e) {
    mostrarError(e)
  } finally {
    descargando.value = false
  }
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
        <strong class="tabular-nums"> {{ poblacion.data.value?.totalRegistrosPoblacion ?? 0 }}</strong>
      </span>
      <span v-if="tituloTotal" data-testid="total-poblacion">
        <span class="text-surface-600 dark:text-surface-400">{{ tituloTotal }}:</span>
        <strong class="tabular-nums"> {{ formatearMonto(poblacion.data.value?.totalMontoPoblacion ?? 0) }}</strong>
      </span>
    </div>

    <!-- ---------- Carga del Excel ---------- -->
    <section v-if="!soloLectura" class="flex flex-col gap-3">
      <div class="flex flex-wrap items-center gap-3">
        <input ref="inputArchivo" type="file" class="hidden" accept=".xlsx,.xlsm,.csv" @change="onArchivoElegido" />
        <Button
          :label="hayPoblacion ? 'Reemplazar población' : 'Cargar población (Excel o CSV)'"
          icon="pi pi-upload"
          size="small"
          :loading="vistaPrevia.isPending.value"
          @click="inputArchivo?.click()"
        />
        <span v-if="archivo" class="text-sm text-surface-600 dark:text-surface-400">{{ archivo.name }}</span>
      </div>

      <Message
        v-if="retomada && archivo && filas.length"
        severity="info"
        size="small"
        :closable="false"
        data-testid="carga-retomada"
      >
        <div class="flex flex-wrap items-center justify-between gap-2">
          <span>
            Retomaste la carga de <strong>{{ archivo.name }}</strong> que dejaste a medias. Todavía no se importó.
          </span>
          <Button
            label="Descartar esta carga"
            severity="secondary"
            text
            size="small"
            data-testid="descartar-carga"
            @click="descartarCarga"
          />
        </div>
      </Message>

      <Message v-if="errorArchivo" severity="error" size="small" @close="errorArchivo = ''">
        {{ errorArchivo }}
      </Message>

      <Message
        v-if="hayAvisosImportacion && ultimaImportacion"
        severity="warn"
        size="small"
        data-testid="avisos-importacion"
        @close="ultimaImportacion = null"
      >
        <p class="font-medium">Al importar:</p>
        <ul class="list-disc pl-5 mt-1 flex flex-col gap-0.5">
          <li v-if="ultimaImportacion.filasTotales.length" data-testid="aviso-totales">
            Se saltaron {{ ultimaImportacion.filasTotales.length === 1 ? 'la fila' : 'las filas' }}
            {{ ultimaImportacion.filasTotales.join(', ') }}: dicen «total» o «subtotal». Si alguna era un registro,
            agrega una columna que lo identifique (por ejemplo, el código).
          </li>
          <li v-if="ultimaImportacion.filasNoDatos.length">
            Se saltaron {{ ultimaImportacion.filasNoDatos.length === 1 ? 'la fila' : 'las filas' }}
            {{ ultimaImportacion.filasNoDatos.join(', ') }}: tienen importe pero nada en las columnas que
            identifican al registro (suelen ser totales sin rótulo).
          </li>
          <li v-if="ultimaImportacion.filasOcultas.length" data-testid="aviso-ocultas">
            {{ ultimaImportacion.filasOcultas.length === 1 ? 'La fila' : 'Las filas' }}
            {{ ultimaImportacion.filasOcultas.join(', ') }}
            {{ ultimaImportacion.filasOcultas.length === 1 ? 'estaba oculta' : 'estaban ocultas' }} (o filtradas) en
            el Excel y se importaron igual.
          </li>
          <li v-if="ultimaImportacion.celdasCompletadas">
            {{ ultimaImportacion.celdasCompletadas }}
            {{ ultimaImportacion.celdasCompletadas === 1 ? 'celda combinada se completó' : 'celdas combinadas se completaron' }}
            con el valor de la celda de arriba, como se ven en Excel.
          </li>
          <li v-if="ultimaImportacion.valoresRecortados">
            {{ ultimaImportacion.valoresRecortados }}
            {{ ultimaImportacion.valoresRecortados === 1 ? 'código o descripción era' : 'códigos o descripciones eran' }}
            muy largos para el sorteo y se recortaron; el texto completo queda en la fila original.
          </li>
          <li v-if="ultimaImportacion.sinSaldo">
            {{ ultimaImportacion.sinSaldo }}
            {{ ultimaImportacion.sinSaldo === 1 ? 'registro vino' : 'registros vinieron' }} sin importe: se
            importaron igual y pueden salir en el sorteo.
          </li>
          <li v-if="ultimaImportacion.saldosNegativos || ultimaImportacion.saldosEnCero">
            {{ ultimaImportacion.saldosNegativos }} con importe negativo y {{ ultimaImportacion.saldosEnCero }} en
            cero: se importaron; conviene revisarlos en las observaciones.
          </li>
        </ul>
      </Message>

      <Message v-if="hayPoblacion && !filas.length" severity="secondary" size="small" :closable="false">
        Cargar un archivo nuevo <strong>reemplaza</strong> la población actual, las partidas específicas y el
        sorteo.
      </Message>
    </section>

    <!-- ---------- Vista previa + mapeo ---------- -->
    <section v-if="filas.length" class="flex flex-col gap-4">
      <div>
        <h3 :class="claseLabel">Vista previa del archivo</h3>
        <p class="text-xs text-surface-600 dark:text-surface-400 mt-0.5">
          Todavía no se importó nada. Indica dónde está la cabecera y qué significa cada columna. Ninguna es
          obligatoria, tampoco el importe, pero hace falta al menos una. Las demás columnas del Excel se guardan igual y
          se ven en la tabla y en el Excel del resultado.
        </p>
      </div>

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
          El archivo tiene {{ hojas.length }} hojas. Elige la que tiene la población; cambiarla vuelve a pedir el
          mapeo de columnas.
        </p>
      </div>

      <div class="overflow-x-auto border border-surface-200 dark:border-surface-700 rounded-lg">
        <table class="text-xs w-full">
          <tbody>
            <tr
              v-for="f in filas"
              :key="f.numeroFilaExcel"
              :class="f.numeroFilaExcel === mapeo.filaCabecera ? 'bg-primary-50 dark:bg-primary-950/40 font-medium' : ''"
            >
              <td
                class="px-2 py-1 text-surface-600 dark:text-surface-400 tabular-nums border-r border-surface-200 dark:border-surface-700"
              >
                {{ f.numeroFilaExcel }}
              </td>
              <!-- clave-por-posicion: la identidad de una celda es su columna, y la vista previa es de solo lectura. -->
              <td v-for="(celda, i) in f.celdas" :key="i" class="px-2 py-1 whitespace-nowrap">{{ celda }}</td>
            </tr>
          </tbody>
        </table>
      </div>

      <div class="flex flex-wrap items-center gap-3">
        <p class="text-xs text-surface-600 dark:text-surface-400" data-testid="filas-mostradas">
          Mostrando las filas 1–{{ hastaFila }} de {{ totalFilas }} de la hoja.
        </p>
        <Button
          v-if="hayMasFilas"
          data-testid="cargar-mas-filas"
          label="Ver más filas"
          icon="pi pi-angle-down"
          size="small"
          severity="secondary"
          text
          :loading="vistaPrevia.isPending.value"
          @click="cargarMasFilas"
        />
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
          <p class="text-xs text-surface-600 dark:text-surface-400">
            Los datos empiezan en la fila siguiente.
            <span v-if="hayMasFilas">Si la cabecera está más abajo, carga más filas para poder elegirla.</span>
          </p>
        </div>

        <div class="flex flex-col gap-1.5">
          <label for="nombrePoblacion" :class="claseLabel">Nombre de la población</label>
          <InputText id="nombrePoblacion" v-model="nombrePoblacion" fluid :invalid="!!errorNombre" />
          <Message v-if="errorNombre" severity="error" size="small" variant="simple">{{ errorNombre }}</Message>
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
          data-testid="importar"
          @click="onImportar"
        />
      </div>
    </section>

    <!-- ---------- Observaciones: el resumen acá, el detalle en .txt ---------- -->
    <section
      v-if="hayPoblacion && observaciones.data.value"
      class="rounded-lg border border-surface-200 dark:border-surface-700 p-3 flex flex-col gap-2"
      data-testid="observaciones"
    >
      <div class="flex flex-wrap items-center justify-between gap-2">
        <h3 :class="claseLabel">Observaciones sobre la población</h3>
        <Button
          label="Descargar detalle (.txt)"
          icon="pi pi-download"
          size="small"
          outlined
          :loading="descargando"
          data-testid="descargar-observaciones"
          @click="onDescargarObservaciones"
        />
      </div>
      <p v-if="!gruposConAlgo.length" class="text-sm text-surface-600 dark:text-surface-400">
        No hay nada que señalar en los {{ observaciones.data.value.registros }} registros.
      </p>
      <ul v-else class="flex flex-col gap-1 text-sm">
        <li v-for="g in gruposConAlgo" :key="g.clave" :data-testid="`observacion-${g.clave}`">
          <strong class="tabular-nums">{{ g.cantidad }}</strong> · {{ g.titulo }}
          <span v-if="g.yaEspecificas" class="text-xs text-surface-600 dark:text-surface-400">
            ({{ g.yaEspecificas }} ya {{ g.yaEspecificas === 1 ? 'es partida específica' : 'son partidas específicas' }})
          </span>
          <span class="block text-xs text-surface-600 dark:text-surface-400">{{ g.sugerencia }}</span>
        </li>
      </ul>
      <p class="text-xs text-surface-600 dark:text-surface-400">
        <template v-if="observaciones.data.value.materialidadEjecucion != null">
          La materialidad de ejecución es la de 4.1:
          {{ formatearMonto(observaciones.data.value.materialidadEjecucion) }}.
        </template>
        <template v-else>
          Sin materialidad de ejecución en 4.1, la regla que la usa no se aplica.
        </template>
        Señalan, no marcan: marcar una partida específica es decisión del auditor.
      </p>
    </section>

    <!-- ---------- Población cargada + partidas específicas ---------- -->
    <section v-if="hayPoblacion" class="flex flex-col gap-3">
      <div class="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h3 :class="claseLabel">Partidas específicas</h3>
          <p class="text-xs text-surface-600 dark:text-surface-400 mt-0.5">
            Marca los registros que se examinan sí o sí. Van enteros a la muestra y no vuelven a entrar al sorteo.
          </p>
        </div>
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
        scrollable
        @page="onPagina"
      >
        <Column header="" class="w-12">
          <template #body="{ data }">
            <Checkbox
              :model-value="estaMarcado(data.id)"
              binary
              :disabled="soloLectura"
              :aria-label="`Marcar el registro ${data.posicion} como partida específica`"
              @update:model-value="alternar(data.id)"
            />
          </template>
        </Column>
        <Column field="posicion" header="Reg." class="w-16" />
        <!-- Las columnas del Excel, con sus nombres (V42); en una población anterior, las cuatro de siempre. -->
        <Column
          v-for="col in columnasTabla"
          :key="col.clave"
          :header="col.titulo"
          :header-class="col.esImporte ? 'whitespace-nowrap text-right' : 'whitespace-nowrap'"
          :body-class="col.esImporte ? 'text-right tabular-nums whitespace-nowrap' : ''"
        >
          <template #body="{ data }">{{ formatearCelda(col.valor(data), col.esImporte) }}</template>
        </Column>
      </DataTable>
    </section>

    <p v-else-if="!filas.length" class="text-sm text-surface-600 dark:text-surface-400 py-2">
      Todavía no se cargó ninguna población en este muestreo.
    </p>
  </div>
</template>
