<script setup lang="ts">
import { computed, nextTick, onBeforeUnmount, reactive, ref, watch } from 'vue'
import Button from 'primevue/button'
import Select from 'primevue/select'
import InputText from 'primevue/inputtext'
import CampoNumero from '@/components/CampoNumero.vue'
import ZonaSubida from '@/components/archivos/ZonaSubida.vue'
import IconoArchivo from '@/components/archivos/IconoArchivo.vue'
import IconField from 'primevue/iconfield'
import InputIcon from 'primevue/inputicon'
import Message from 'primevue/message'
import DataTable, { type DataTablePageEvent, type DataTableSortEvent } from 'primevue/datatable'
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
  avisoSaldosIlegibles,
  columnaParaApi,
  columnasDeLaPoblacion,
  columnasProbables,
  etiquetaColumna,
  filaCabeceraProbable,
  filaHeaderDesdeCabecera,
  formatearCelda,
  motivoMapeoInvalido,
  paginaDelRegistro,
  totalColumnas,
  type FilaPreview,
} from '@/lib/muestreo'
import { partirPorCoincidencia } from '@/lib/resaltado'
import { columnasFiltrables, textoDelFiltro, textoDelOrden } from '@/lib/filtrosPoblacion'
import EditorFiltrosPoblacion from '@/components/fase/EditorFiltrosPoblacion.vue'
import { useDebounce } from '@/composables/useDebounce'
import { prefiereMenosMovimiento } from '@/lib/animacion'
import { nombrePoblacionSchema } from '@/schemas/muestreo'
import { mensajeError, mostrarError } from '@/lib/errores'
import {
  descargarObservaciones,
  type HojaExcel,
  type FiltroColumna,
  type PoblacionElemento,
  type ResumenImportacion,
} from '@/api/muestreo'
import { toastExito } from '@/lib/toast'
import {
  descartarBorradorPoblacion,
  guardarBorradorPoblacion,
  leerBorradorPoblacion,
} from '@/lib/borradoresPoblacion'
import { LOCALE_NUMEROS, formatearMonto } from '@/lib/formato'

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
/** «Siguiente: sortear la muestra»: el panel cambia de paso (piloto, 2026-10-25: dos importaron y no sortearon). */
const emit = defineEmits<{ irAlSorteo: [] }>()

const soloLectura = computed(() => props.bloqueado === true)

const pagina = ref(0)
/** Filas por página: 20, 50 o 100, a elección (2026-10-02). */
const tamano = ref(20)

/*
 * Moverse por la población (2026-10-02, pedido del autor, y B6 del Dr. Mendoza: «filtrar y ordenar la población»).
 * La búsqueda, el filtro y el orden los hace el servidor: una población puede tener decenas de miles de registros y
 * acá llega una página. Solo cambian la vista: el sorteo siempre usa el número de registro.
 */
const buscar = ref('')
const buscarDemorado = useDebounce(buscar, 300)
const soloPartidas = ref(false)
/** La columna por la que se ordena (clic en su encabezado); sin ella, por número de registro. */
const ordenarPor = ref<string | null>(null)
const direccion = ref<'ASC' | 'DESC'>('ASC')
/** Los filtros por columna aplicados (B6): los arma `EditorFiltrosPoblacion`. */
const filtrosColumna = ref<FiltroColumna[]>([])
const editorFiltrosAbierto = ref(false)

const poblacion = usePoblacion(
  () => props.muestreoId,
  () => ({
    page: pagina.value,
    size: tamano.value,
    buscar: buscarDemorado.value,
    soloPartidas: soloPartidas.value,
    ordenarPor: ordenarPor.value,
    direccion: direccion.value,
    filtros: filtrosColumna.value,
  }),
)

const hayFiltrosPoblacion = computed(
  () =>
    buscar.value.trim() !== '' ||
    soloPartidas.value ||
    ordenarPor.value !== null ||
    filtrosColumna.value.length > 0,
)
/** Si lo que se ve es una parte de la población: para decir «X de Y registros coinciden». */
const vistaRecortada = computed(
  () => buscar.value.trim() !== '' || soloPartidas.value || filtrosColumna.value.length > 0,
)

/** «Ir al registro» deja los filtros limpios a propósito: el `watch` de abajo no tiene que volver a la página 1. */
let saltandoAlRegistro = false
watch([buscar, soloPartidas, ordenarPor, direccion, filtrosColumna], () => {
  if (saltandoAlRegistro) {
    saltandoAlRegistro = false
    return
  }
  pagina.value = 0
  registroBuscado.value = null
})

function limpiarFiltrosPoblacion() {
  buscar.value = ''
  soloPartidas.value = false
  ordenarPor.value = null
  direccion.value = 'ASC'
  filtrosColumna.value = []
  editorFiltrosAbierto.value = false
}

/** Clic en un encabezado: ordena por esa columna; el tercero (`removable-sort`) vuelve al número de registro. */
function onOrden(evento: DataTableSortEvent) {
  ordenarPor.value = typeof evento.sortField === 'string' && evento.sortOrder ? evento.sortField : null
  direccion.value = evento.sortOrder === -1 ? 'DESC' : 'ASC'
}

function aplicarFiltrosColumna(filtros: FiltroColumna[]) {
  filtrosColumna.value = filtros
  editorFiltrosAbierto.value = false
}

function quitarFiltroColumna(indice: number) {
  filtrosColumna.value = filtrosColumna.value.filter((_, i) => i !== indice)
}

// --- Ir a un registro ---------------------------------------------------------------------------------------------

const registroParaIr = ref<number | null>(null)
/** El registro al que se saltó: su fila queda resaltada. */
const registroBuscado = ref<number | null>(null)
const errorIr = ref('')

/**
 * Salta a la página del registro, en su contexto —con los de antes y los de después— en vez de filtrar: el número de
 * registro va de 1 a N sin huecos, así que la página sale de una cuenta (`paginaDelRegistro`).
 */
function irAlRegistro() {
  errorIr.value = ''
  const total = poblacion.data.value?.totalRegistrosPoblacion ?? 0
  const destino = paginaDelRegistro(registroParaIr.value, total, tamano.value)
  if (destino == null) {
    errorIr.value = `La población va del registro 1 al ${total.toLocaleString(LOCALE_NUMEROS)}.`
    return
  }
  if (hayFiltrosPoblacion.value) {
    saltandoAlRegistro = true
    limpiarFiltrosPoblacion()
  }
  pagina.value = destino
  registroBuscado.value = registroParaIr.value
}

/** Cuando llega la página del registro buscado, su fila se trae a la vista. */
watch(
  () => poblacion.data.value,
  async () => {
    if (registroBuscado.value == null) return
    await nextTick()
    document
      .querySelector('[data-testid="tabla-poblacion"] .fila-buscada')
      ?.scrollIntoView({ block: 'center', behavior: prefiereMenosMovimiento() ? 'auto' : 'smooth' })
  },
)
const vistaPrevia = useVistaPreviaPoblacion(() => props.faseId)
const importar = useImportarPoblacion(() => props.muestreoId)
const guardarPartidas = useGuardarPartidasEspecificas(() => props.muestreoId)

/**
 * Si hay población cargada. Con el total de toda la población y no con el de la página: con un filtro que no encuentra
 * nada, la tabla queda vacía pero la población sigue ahí (y con ella las observaciones y el filtro para deshacerlo).
 */
const hayPoblacion = computed(() => {
  const d = poblacion.data.value
  if (!d) return false
  return (d.totalRegistrosPoblacion ?? 0) > 0 || d.totalElementos > 0 || hayFiltrosPoblacion.value
})
const observaciones = useObservaciones(() => props.muestreoId, hayPoblacion)

// --- Carga y mapeo ------------------------------------------------------------------------------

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
    etiqueta: `Fila ${f.numeroFilaExcel}: ${f.celdas.filter(Boolean).slice(0, 4).join(' · ') || '(vacía)'}`,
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

/**
 * Los que vinieron con el importe vacío. Los que traían algo que no es un monto («N/A») también cuentan en `sinSaldo`,
 * pero se avisan aparte, con su fila: repetirlos en este aviso los contaría dos veces (2026-10-09).
 */
const sinImporteVacio = computed(() =>
  Math.max(0, (ultimaImportacion.value?.sinSaldo ?? 0) - (ultimaImportacion.value?.saldosIlegibles?.length ?? 0)),
)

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
      r.celdasCompletadas > 0 ||
      (r.filasNotas?.length ?? 0) > 0 ||
      (r.saldosIlegibles?.length ?? 0) > 0)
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

/** Lo elegido o lo soltado en la zona de subida (2026-10-02). Lo soltado no pasa por el `accept`: se valida acá. */
async function recibirArchivoPoblacion(elegido: File) {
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
  // Suposición razonable y editable (`lib/muestreo`): una fila de títulos seguida de datos con números.
  mapeo.filaCabecera = filaCabeceraProbable(filas.value)
  sugerirColumnas()
}

/** Cuántas columnas se sugirieron por la cabecera: se avisa para que se revisen antes de importar. */
const sugeridas = ref(0)

/** Las columnas, sugeridas por el texto de la cabecera elegida (piloto, 2026-10-25). Las que no se reconocen, vacías. */
function sugerirColumnas() {
  const s = columnasProbables(cabecera.value)
  mapeo.colNumeroFila = s.colNumeroFila ?? null
  mapeo.colCodigo = s.colCodigo ?? null
  mapeo.colCliente = s.colCliente ?? null
  mapeo.colSaldo = s.colSaldo ?? null
  sugeridas.value = Object.keys(s).length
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
  columnasDeLaPoblacion(
    poblacion.data.value?.columnas,
    poblacion.data.value?.etiquetas,
    poblacion.data.value?.columnasNumericas,
  ),
)
/** Las que se ofrecen para filtrar: el número de registro y las de la tabla, cada una con su tipo (V45). */
const columnasParaFiltrar = computed(() => columnasFiltrables(columnasTabla.value))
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
  tamano.value = evento.rows
}

/** Las columnas donde busca el servidor (código y descripción): solo ahí se resalta lo encontrado. */
function esColumnaBuscable(clave: string, titulo: string): boolean {
  const etiquetas = poblacion.data.value?.etiquetas
  if (!etiquetas) return clave === 'codigo' || clave === 'cliente'
  return titulo === etiquetas.codigo || titulo === etiquetas.descripcion
}

function tramosDeCelda(texto: string) {
  return partirPorCoincidencia(texto, buscarDemorado.value)
}

/** Cada fila: resaltada si es partida específica, y más todavía si es la que se fue a buscar. */
function claseDeFila(fila: PoblacionElemento) {
  return {
    'fila-partida': estaMarcado(fila.id),
    'fila-buscada': fila.posicion === registroBuscado.value,
  }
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

const claseLabel = 'etiqueta-campo'
</script>

<template>
  <div class="flex flex-col gap-5">
    <!-- ---------- Estado actual de la población ---------- -->
    <div
      v-if="hayPoblacion"
      class="rounded-lg bg-surface-100 dark:bg-surface-800 p-3 flex flex-wrap gap-x-6 gap-y-1 text-sm"
    >
      <span>
        <span class="texto-secundario">Población:</span>
        <strong> {{ poblacion.data.value?.poblacionNombre ?? '—' }}</strong>
      </span>
      <span>
        <span class="texto-secundario">Registros:</span>
        <strong class="tabular-nums"> {{ poblacion.data.value?.totalRegistrosPoblacion ?? 0 }}</strong>
      </span>
      <span v-if="tituloTotal" data-testid="total-poblacion">
        <span class="texto-secundario">{{ tituloTotal }}:</span>
        <strong class="tabular-nums"> {{ formatearMonto(poblacion.data.value?.totalMontoPoblacion ?? 0) }}</strong>
      </span>
    </div>

    <!-- ---------- Carga del Excel ---------- -->
    <section v-if="!soloLectura" class="flex flex-col gap-3">
      <!-- Se arrastra o se elige (2026-10-02); primero hay una vista previa: nada se guarda hasta importar. -->
      <ZonaSubida
        accept=".xlsx,.xlsm,.csv"
        :texto="hayPoblacion ? 'Para reemplazar la población, arrastra otro Excel o CSV acá' : 'Arrastra el Excel o CSV de la población acá'"
        detalle="Excel .xlsx o .xlsm, o CSV. Primero se ve una vista previa: nada se guarda hasta importar."
        :cargando="vistaPrevia.isPending.value"
        :compacta="hayPoblacion"
        @elegir="recibirArchivoPoblacion"
      />
      <div v-if="archivo" class="flex items-center gap-2 text-sm">
        <IconoArchivo :nombre="archivo.name" chico />
        <span class="font-semibold break-all">{{ archivo.name }}</span>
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
          <li v-if="ultimaImportacion.filasNotas?.length" data-testid="aviso-notas">
            Se saltaron {{ ultimaImportacion.filasNotas.length === 1 ? 'la fila' : 'las filas' }}
            {{ ultimaImportacion.filasNotas.join(', ') }}: parecen notas o firmas al pie de la tabla, no registros.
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
          <li v-if="ultimaImportacion.saldosIlegibles?.length" data-testid="aviso-saldos-ilegibles">
            {{ avisoSaldosIlegibles(ultimaImportacion.saldosIlegibles) }} Si deberían tener importe, corrígelos en el
            Excel y vuelve a importarlo.
          </li>
          <li v-if="sinImporteVacio" data-testid="aviso-sin-importe">
            {{ sinImporteVacio }}
            {{ sinImporteVacio === 1 ? 'registro vino' : 'registros vinieron' }} sin importe: se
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
        <p class="text-xs texto-secundario mt-0.5">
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
        <p class="text-xs texto-secundario">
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
                class="px-2 py-1 texto-secundario tabular-nums border-r border-surface-200 dark:border-surface-700"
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
        <p class="text-xs texto-secundario" data-testid="filas-mostradas">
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
            @change="sugerirColumnas"
          />
          <p class="text-xs texto-secundario">
            Los datos empiezan en la fila siguiente.
            <span v-if="hayMasFilas">Si la cabecera está más abajo, carga más filas para poder elegirla.</span>
          </p>
        </div>

        <div class="flex flex-col gap-1.5">
          <label for="nombrePoblacion" :class="claseLabel">Nombre de la población</label>
          <InputText id="nombrePoblacion" v-model="nombrePoblacion" fluid :invalid="!!errorNombre" />
          <Message v-if="errorNombre" severity="error" size="small" variant="simple">{{ errorNombre }}</Message>
        </div>

        <Message
          v-if="sugeridas"
          severity="info"
          size="small"
          class="sm:col-span-2"
          data-testid="columnas-sugeridas"
        >
          {{ sugeridas === 1 ? 'Se sugirió una columna' : `Se sugirieron ${sugeridas} columnas` }} por el texto de la
          cabecera: revísalas antes de importar.
        </Message>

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
        <span v-if="motivoInvalido" class="text-xs texto-secundario">{{ motivoInvalido }}</span>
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
      <p v-if="!gruposConAlgo.length" class="text-sm texto-secundario">
        No hay nada que señalar en los {{ observaciones.data.value.registros }} registros.
      </p>
      <ul v-else class="flex flex-col gap-1 text-sm">
        <li v-for="g in gruposConAlgo" :key="g.clave" :data-testid="`observacion-${g.clave}`">
          <strong class="tabular-nums">{{ g.cantidad }}</strong> · {{ g.titulo }}
          <span v-if="g.yaEspecificas" class="text-xs texto-secundario">
            ({{ g.yaEspecificas }} ya {{ g.yaEspecificas === 1 ? 'es partida específica' : 'son partidas específicas' }})
          </span>
          <span class="block text-xs texto-secundario">{{ g.sugerencia }}</span>
        </li>
      </ul>
      <p class="text-xs texto-secundario">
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

    <!-- El siguiente paso, a la vista: después de importar, la pantalla sigue en «Población». -->
    <div
      v-if="hayPoblacion && !filas.length && !soloLectura"
      class="flex flex-wrap items-center justify-end gap-3"
      data-testid="siguiente-sorteo"
    >
      <span class="text-sm texto-secundario">
        Cuando termines de revisar la población y de marcar las partidas específicas, sigue con el sorteo.
      </span>
      <Button
        label="Siguiente: sortear la muestra"
        icon="pi pi-arrow-right"
        icon-pos="right"
        size="small"
        data-testid="ir-al-sorteo"
        @click="emit('irAlSorteo')"
      />
    </div>

    <!-- ---------- Población cargada + partidas específicas ---------- -->
    <section v-if="hayPoblacion" class="flex flex-col gap-3">
      <div class="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h3 :class="claseLabel">Partidas específicas</h3>
          <p class="text-xs texto-secundario mt-0.5">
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

      <!--
        Moverse por la población (2026-10-02): buscar, ir a un registro, ver solo las partidas específicas y ordenar
        por importe. Todo lo hace el servidor; solo cambia la vista, nunca el sorteo.
      -->
      <div class="barra-poblacion" data-testid="barra-poblacion">
        <div class="flex flex-wrap items-start gap-3">
          <IconField class="min-w-0 grow basis-64">
            <InputIcon class="pi pi-search" />
            <InputText
              v-model="buscar"
              placeholder="Buscar por N° de registro, código o descripción"
              fluid
              aria-label="Buscar en la población"
              data-testid="buscar-poblacion"
            />
          </IconField>

          <form class="flex items-start gap-2" @submit.prevent="irAlRegistro">
            <div class="flex w-40 flex-col gap-1">
              <CampoNumero
                v-model="registroParaIr"
                input-id="irAlRegistro"
                :max-fraction-digits="0"
                placeholder="N° de registro"
                aria-label="Número de registro al que ir"
                :invalid="!!errorIr"
                data-testid="ir-registro"
              />
              <small v-if="errorIr" class="text-xs text-red-700 dark:text-red-400" data-testid="error-ir">
                {{ errorIr }}
              </small>
            </div>
            <Button type="submit" label="Ir" icon="pi pi-arrow-right" icon-pos="right" outlined />
          </form>
        </div>

        <div class="mt-3 flex flex-wrap items-center gap-2">
          <button
            type="button"
            class="filtro-pildora"
            :aria-pressed="soloPartidas"
            data-testid="solo-partidas"
            @click="soloPartidas = !soloPartidas"
          >
            <i class="pi pi-star" aria-hidden="true" />
            Solo partidas específicas
            <span class="filtro-conteo">{{ poblacion.data.value?.partidasEspecificas ?? 0 }}</span>
          </button>
          <button
            type="button"
            class="filtro-pildora"
            :aria-pressed="editorFiltrosAbierto || filtrosColumna.length > 0"
            :aria-expanded="editorFiltrosAbierto"
            aria-controls="editor-filtros-poblacion"
            data-testid="abrir-filtros"
            @click="editorFiltrosAbierto = !editorFiltrosAbierto"
          >
            <i class="pi pi-filter" aria-hidden="true" />
            Filtrar por columna
            <span v-if="filtrosColumna.length" class="filtro-conteo">{{ filtrosColumna.length }}</span>
          </button>
          <span v-if="soloPartidas && sincronizado" class="text-xs texto-secundario">
            Muestra las ya guardadas: guarda la selección para ver los cambios.
          </span>
          <Button
            v-if="hayFiltrosPoblacion"
            label="Limpiar"
            icon="pi pi-times"
            text
            size="small"
            severity="secondary"
            @click="limpiarFiltrosPoblacion"
          />
          <span class="ml-auto text-sm texto-secundario tabular-nums" data-testid="resumen-vista">
            <template v-if="vistaRecortada">
              {{ (poblacion.data.value?.totalElementos ?? 0).toLocaleString(LOCALE_NUMEROS) }} de
              {{ (poblacion.data.value?.totalRegistrosPoblacion ?? 0).toLocaleString(LOCALE_NUMEROS) }} registros
              coinciden
            </template>
            <template v-else>
              {{ (poblacion.data.value?.totalElementos ?? 0).toLocaleString(LOCALE_NUMEROS) }} registros
            </template>
          </span>
        </div>

        <!-- Lo aplicado, a la vista: cada filtro y el orden en una etiqueta que se quita con un clic. -->
        <ul
          v-if="filtrosColumna.length || ordenarPor"
          class="mt-3 flex flex-wrap items-center gap-2"
          aria-label="Filtros y orden aplicados"
        >
          <li v-for="(f, i) in filtrosColumna" :key="`${f.columna}-${f.modo}-${f.valor}`" class="chip-filtro" data-testid="chip-filtro">
            <i class="pi pi-filter text-xs" aria-hidden="true" />
            {{ textoDelFiltro(f, columnasParaFiltrar) }}
            <button
              type="button"
              class="chip-quitar"
              :aria-label="`Quitar el filtro ${textoDelFiltro(f, columnasParaFiltrar)}`"
              @click="quitarFiltroColumna(i)"
            >
              <i class="pi pi-times" aria-hidden="true" />
            </button>
          </li>
          <li v-if="ordenarPor" class="chip-filtro chip-orden" data-testid="chip-orden">
            <i :class="direccion === 'DESC' ? 'pi pi-sort-amount-down' : 'pi pi-sort-amount-up'" class="text-xs" aria-hidden="true" />
            {{ textoDelOrden(ordenarPor, direccion, columnasParaFiltrar) }}
            <button
              type="button"
              class="chip-quitar"
              aria-label="Volver al orden por número de registro"
              @click="ordenarPor = null"
            >
              <i class="pi pi-times" aria-hidden="true" />
            </button>
          </li>
        </ul>

        <Transition name="aparecer">
          <EditorFiltrosPoblacion
            v-if="editorFiltrosAbierto"
            id="editor-filtros-poblacion"
            class="mt-3"
            :columnas="columnasParaFiltrar"
            :filtros="filtrosColumna"
            @aplicar="aplicarFiltrosColumna"
            @cerrar="editorFiltrosAbierto = false"
          />
        </Transition>
      </div>

      <DataTable
        :value="elementos"
        lazy
        paginator
        :rows="tamano"
        :rows-per-page-options="[20, 50, 100]"
        :first="pagina * tamano"
        :total-records="poblacion.data.value?.totalElementos ?? 0"
        :loading="poblacion.isFetching.value"
        paginator-template="FirstPageLink PrevPageLink PageLinks NextPageLink LastPageLink CurrentPageReport RowsPerPageDropdown"
        current-page-report-template="{first}–{last} de {totalRecords}"
        :row-class="claseDeFila"
        :sort-field="ordenarPor ?? undefined"
        :sort-order="ordenarPor ? (direccion === 'DESC' ? -1 : 1) : undefined"
        removable-sort
        data-key="id"
        class="tabla-poblacion text-sm"
        striped-rows
        scrollable
        scroll-height="36rem"
        data-testid="tabla-poblacion"
        @page="onPagina"
        @sort="onOrden"
      >
        <template #empty>
          <div class="py-6 text-center text-sm texto-secundario">
            Ningún registro coincide.
            <Button label="Limpiar filtros" text size="small" @click="limpiarFiltrosPoblacion" />
          </div>
        </template>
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
        <Column header="Reg." class="w-24" sortable sort-field="posicion">
          <template #body="{ data }">
            <span class="registro-pildora">{{ data.posicion }}</span>
          </template>
        </Column>
        <!-- Las columnas del Excel, con sus nombres (V42); en una población anterior, las cuatro de siempre. -->
        <Column
          v-for="col in columnasTabla"
          :key="col.clave"
          :header="col.titulo"
          sortable
          :sort-field="col.clave"
          :header-class="col.esImporte ? 'whitespace-nowrap text-right' : 'whitespace-nowrap'"
          :body-class="col.esImporte ? 'text-right tabular-nums whitespace-nowrap font-semibold' : ''"
        >
          <template #body="{ data }">
            <template v-if="!col.esImporte && buscarDemorado.trim() && esColumnaBuscable(col.clave, col.titulo)">
              <!-- clave-por-posicion: los tramos son de solo lectura y se recalculan enteros con cada búsqueda. -->
              <template v-for="(t, i) in tramosDeCelda(formatearCelda(col.valor(data), false))" :key="i">
                <mark v-if="t.coincide" class="resaltado">{{ t.texto }}</mark>
                <template v-else>{{ t.texto }}</template>
              </template>
            </template>
            <template v-else>{{ formatearCelda(col.valor(data), col.esImporte) }}</template>
          </template>
        </Column>
      </DataTable>
    </section>

    <p v-else-if="!filas.length" class="text-sm texto-secundario py-2">
      Todavía no se cargó ninguna población en este muestreo.
    </p>
  </div>
</template>
