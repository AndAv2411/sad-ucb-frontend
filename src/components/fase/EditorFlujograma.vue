<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import { AxiosError } from 'axios'
import Button from 'primevue/button'
import Dialog from 'primevue/dialog'
import Message from 'primevue/message'
import ProgressSpinner from 'primevue/progressspinner'
import { useConfirm } from 'primevue/useconfirm'
import ErrorDeCarga from '@/components/ErrorDeCarga.vue'
import { normalizarError } from '@/api/http'
import { traerEvidencia, type Evidencia } from '@/api/evidencias'
import { useNuevaVersionEvidencia, useSubirEvidencia } from '@/composables/useEvidencias'
import { usarRegistroFormularios } from '@/composables/useCambiosSinGuardar'
import { useTema } from '@/composables/useTema'
import {
  DRAWIO_URL,
  ESPERA_EDITOR_MS,
  LECTURA_CABECERA_PNG,
  archivoDesdeDataUrl,
  blobABytes,
  blobADataUrl,
  blobDesdeDataUrl,
  esPngDeDrawio,
  leerMensaje,
  nombreDeFlujograma,
  origenDe,
  urlDelEditor,
} from '@/lib/drawio'
import { mensajeError } from '@/lib/errores'
import { toastExito } from '@/lib/toast'
import { MAX_EVIDENCIA_BYTES } from '@/types/domain'

/**
 * El editor de flujogramas de la 3.2 (B4b del Dr. Mendoza, 2026-10-06): draw.io, servido en local, en un diálogo casi a
 * pantalla completa. Cada diagrama se guarda **por ciclo** como un PNG que lleva el diagrama adentro: se ve en
 * cualquier lado y se vuelve a abrir acá para editarlo. El primero se sube como un flujograma más del ciclo; los
 * siguientes, como **versiones** de ese archivo (las de siempre).
 *
 * Reglas que sostiene:
 * - **`postMessage` es una frontera de confianza** (`lib/drawio`): solo se aceptan mensajes del origen de draw.io y de
 *   la ventana de **este** iframe, y se le manda siempre a ese origen, nunca a `'*'`.
 * - **Nunca se pierde un dibujo.** Si la subida falla (red, una versión que subió otro, la sub-fase firmada mientras
 *   tanto), el editor sigue abierto con el diagrama, dice por qué, y deja reintentar o bajar el PNG. Lo que se dibuja
 *   mientras una subida está en curso sigue contando como «sin guardar».
 * - **Una subida a la vez**: un guardado que llega mientras otro sube espera su turno, y se sube el más nuevo.
 * - Con cambios sin guardar, cerrar pide confirmación, y el aviso al salir de la página (`useCambiosSinGuardar`) lo cuenta.
 * - Si draw.io no responde (`ESPERA_EDITOR_MS`), lo dice y deja reintentar, en vez de quedarse «abriendo» para siempre.
 *
 * Revisión de código del 2026-10-06: tiempo de espera del editor, nada que subir sin cambios, subidas en fila, cambios
 * durante la subida, versión que subió otro, descarga por `blob:` y la ventana del iframe sin una prop para los tests.
 */
const visible = defineModel<boolean>('visible', { required: true })
const props = defineProps<{
  faseId: number
  ciclo: { id: number; nombre: string }
  /** El flujograma a editar; `null` para dibujar uno nuevo. */
  evidencia: Evidencia | null
}>()

/** Cuánto se espera, desde afuera, a que el editor devuelva el PNG y se suba. */
const ESPERA_GUARDADO_MS = 60_000

const confirm = useConfirm()
const tema = useTema()
const subir = useSubirEvidencia()
const nuevaVersion = useNuevaVersionEvidencia()

const ORIGEN = origenDe(DRAWIO_URL)
const iframe = ref<HTMLIFrameElement | null>(null)
const src = ref('')
/** Cambia en cada apertura: «Reintentar» vuelve a crear el iframe. */
const claveIframe = ref(0)
const nombre = computed(() => nombreDeFlujograma(props.ciclo.nombre))

type Estado = 'abriendo' | 'listo' | 'no-editable' | 'error-carga' | 'sin-editor'
const estado = ref<Estado>('abriendo')
const errorCarga = ref<unknown>(null)
const cargando = ref(false)
const modificado = ref(false)
const guardando = ref(false)
const errorGuardar = ref<string | null>(null)
/** El último PNG exportado: para reintentar si la subida falló. */
const ultimoPng = ref<string | null>(null)
/** Un enlace `blob:` a ese PNG, para bajarlo (un data URL en el `href` no abre en Chromium pasados los 2 MB). */
const urlDescarga = ref<string | null>(null)
/** Después de la primera subida, las siguientes son versiones de ese archivo. */
const actual = ref<Evidencia | null>(null)
/** Otra persona subió una versión de este archivo: el reintento lo guarda como un archivo aparte, no como versión. */
const comoArchivoNuevo = ref(false)

let editorIniciado = false
let pngInicial: string | null = null
/** Si el guardado que se pidió era «Guardar y salir». Se conserva si falla: el reintento también cierra. */
let salirTrasGuardar = false
/** Cuántos cambios avisó el editor: una subida solo da por guardado lo que había al exportar. */
let generacion = 0
type Pendiente = { data: string; salir: boolean }
let enCola: Pendiente | null = null

/** Lo que esperaba turno, y la cola vacía. Una función: la cola cambia mientras se espera una subida. */
function tomarCola(): Pendiente | null {
  const esperando = enCola
  enCola = null
  return esperando
}
let temporizadorInicio: ReturnType<typeof setTimeout> | undefined
let temporizadorExterno: ReturnType<typeof setTimeout> | undefined
let resolverExterno: ((ok: boolean) => void) | null = null

function ventana(): Window | null {
  return iframe.value?.contentWindow ?? null
}

function mandar(mensaje: Record<string, unknown>) {
  ventana()?.postMessage(JSON.stringify(mensaje), ORIGEN)
}

function limpiarEsperaInicio() {
  clearTimeout(temporizadorInicio)
}

function liberarDescarga() {
  if (urlDescarga.value) URL.revokeObjectURL(urlDescarga.value)
  urlDescarga.value = null
}

function prepararDescarga(dataUrl: string) {
  liberarDescarga()
  try {
    urlDescarga.value = URL.createObjectURL(blobDesdeDataUrl(dataUrl))
  } catch {
    // No era un PNG: no hay nada que bajar.
  }
}

/** El editor ya pidió su contenido (`init`) y el PNG, si hay uno, ya llegó: se le carga. */
function cargarSiListo() {
  if (!editorIniciado || estado.value !== 'abriendo') return
  if (props.evidencia && !pngInicial) return
  mandar({
    action: 'load',
    autosave: 1,
    title: `Flujograma de ${props.ciclo.nombre}`,
    ...(pngInicial ? { xmlpng: pngInicial } : { xml: '' }),
  })
  estado.value = 'listo'
}

async function abrir() {
  estado.value = 'abriendo'
  errorCarga.value = null
  errorGuardar.value = null
  liberarDescarga()
  modificado.value = false
  ultimoPng.value = null
  actual.value = props.evidencia
  comoArchivoNuevo.value = false
  editorIniciado = false
  pngInicial = null
  salirTrasGuardar = false
  generacion = 0
  enCola = null
  claveIframe.value++
  src.value = urlDelEditor(DRAWIO_URL, tema.esOscuro())
  limpiarEsperaInicio()
  temporizadorInicio = setTimeout(() => {
    if (!editorIniciado) estado.value = 'sin-editor'
  }, ESPERA_EDITOR_MS)
  if (!props.evidencia) return
  cargando.value = true
  try {
    const blob = await traerEvidencia(props.evidencia.id)
    // Para saber si lleva el diagrama basta con el comienzo: el archivo entero se lee una sola vez, después.
    if (!esPngDeDrawio(await blobABytes(blob.slice(0, LECTURA_CABECERA_PNG)))) {
      limpiarEsperaInicio()
      estado.value = 'no-editable'
      return
    }
    pngInicial = await blobADataUrl(blob)
    cargarSiListo()
  } catch (e) {
    limpiarEsperaInicio()
    errorCarga.value = e
    estado.value = 'error-carga'
  } finally {
    cargando.value = false
  }
}

watch(
  visible,
  (abierto) => {
    if (abierto) void abrir()
  },
  { immediate: true },
)

/** «Reintentar» del error de carga (`ErrorDeCarga` espera algo con forma de consulta). */
const consultaCarga = { error: errorCarga, isFetching: cargando, refetch: () => void abrir() }
const mensajeCarga = computed(() =>
  estado.value === 'sin-editor'
    ? 'El editor de flujogramas no respondió. Vuelve a intentarlo en un momento; si sigue igual, avisa a quien administra el sistema.'
    : `No se pudo abrir el flujograma: ${mensajeError(errorCarga.value)}`,
)

function esVersionNoDisponible(e: unknown): boolean {
  const n = normalizarError(e)
  return n.status === 409 && /versión no disponible/i.test(n.title ?? '')
}

/** Sube un PNG. `true` si quedó guardado. */
async function subirPng(dataUrl: string, salir: boolean): Promise<boolean> {
  const generacionExportada = generacion
  ultimoPng.value = dataUrl
  salirTrasGuardar = salir
  guardando.value = true
  errorGuardar.value = null
  liberarDescarga()
  try {
    const archivo = archivoDesdeDataUrl(dataUrl, nombre.value, MAX_EVIDENCIA_BYTES)
    actual.value =
      actual.value && !comoArchivoNuevo.value
        ? await nuevaVersion.mutateAsync({ id: actual.value.id, archivo })
        : await subir.mutateAsync({
            archivo,
            faseId: props.faseId,
            contexto: 'FLUJOGRAMA',
            cicloId: props.ciclo.id,
            descripcion: 'Dibujado en el editor de flujogramas',
          })
    comoArchivoNuevo.value = false
    toastExito(`Flujograma de «${props.ciclo.nombre}» guardado.`)
    // Lo que se dibujó mientras subía no está en este PNG: sigue «sin guardar», y no se cierra aunque se pidiera.
    if (generacion === generacionExportada) {
      modificado.value = false
      mandar({ action: 'status', message: 'Guardado', modified: false })
      if (salir) visible.value = false
    }
    return true
  } catch (e) {
    if (actual.value && !comoArchivoNuevo.value && esVersionNoDisponible(e)) {
      comoArchivoNuevo.value = true
      errorGuardar.value =
        'Otra persona subió una versión nueva de este flujograma mientras lo editabas. Tu dibujo se puede guardar como un archivo aparte del mismo ciclo.'
    } else {
      // Los errores propios (no es un PNG, pesa demasiado) ya vienen en palabras; los del servidor, por `mensajeError`.
      errorGuardar.value = !(e instanceof AxiosError) && e instanceof Error ? e.message : mensajeError(e)
    }
    prepararDescarga(dataUrl)
    return false
  } finally {
    guardando.value = false
  }
}

/**
 * Un PNG que llegó del editor. Si ya hay una subida en curso, espera su turno (queda el más nuevo); al terminar, se
 * sube el que esperaba. Así un doble guardado no crea dos archivos del mismo ciclo.
 */
async function guardarPng(dataUrl: string, salir: boolean) {
  if (guardando.value) {
    enCola = { data: dataUrl, salir: salir || (enCola?.salir ?? false) }
    return
  }
  let siguiente: Pendiente | null = { data: dataUrl, salir }
  let ok = false
  while (siguiente) {
    enCola = null
    ok = await subirPng(siguiente.data, siguiente.salir)
    const esperando = tomarCola()
    if (!ok && esperando) {
      // Falló, pero llegó uno más nuevo mientras tanto: el reintento es con ese.
      ultimoPng.value = esperando.data
      salirTrasGuardar = esperando.salir
      prepararDescarga(esperando.data)
    }
    siguiente = ok ? esperando : null
  }
  terminarGuardadoExterno(ok)
}

function pedirExport(salir: boolean) {
  salirTrasGuardar = salir
  mandar({ action: 'export', format: 'xmlpng', spinKey: 'saving' })
}

async function alRecibir(evento: MessageEvent) {
  const m = leerMensaje(evento, ORIGEN, ventana())
  if (!m) return
  switch (m.event) {
    case 'init':
      editorIniciado = true
      limpiarEsperaInicio()
      cargarSiListo()
      break
    case 'autosave':
      generacion++
      modificado.value = true
      break
    case 'save':
      // Sin cambios no hay nada que subir: ni un diagrama nuevo en blanco ni una versión igual a la anterior.
      if (!modificado.value) {
        if (m.exit) visible.value = false
        else mandar({ action: 'status', message: 'No hay cambios para guardar', modified: false })
        break
      }
      pedirExport(m.exit)
      break
    case 'export':
      if (m.format !== 'xmlpng') break
      await guardarPng(m.data, salirTrasGuardar)
      break
    case 'exit':
      pedirCierre()
      break
  }
}

/** Resuelve la espera de un guardado pedido desde afuera, si la hay. */
function terminarGuardadoExterno(ok: boolean) {
  clearTimeout(temporizadorExterno)
  resolverExterno?.(ok)
  resolverExterno = null
}

/**
 * Guardar desde afuera (el aviso de cambios sin guardar, o antes de «Preparado»): se le pide el PNG al editor y se
 * espera la subida, con un tope: si el editor no contesta, se responde que no se pudo, en vez de quedarse esperando.
 */
function guardarDesdeAfuera(): Promise<boolean> {
  if (!modificado.value) return Promise.resolve(true)
  return new Promise((resolver) => {
    terminarGuardadoExterno(false)
    resolverExterno = resolver
    temporizadorExterno = setTimeout(() => terminarGuardadoExterno(false), ESPERA_GUARDADO_MS)
    pedirExport(false)
  })
}

const registro = usarRegistroFormularios()
const quitarDelRegistro = registro?.registrar({
  hayCambios: () => visible.value && modificado.value,
  guardar: guardarDesdeAfuera,
})

onMounted(() => window.addEventListener('message', alRecibir))
onBeforeUnmount(() => {
  window.removeEventListener('message', alRecibir)
  quitarDelRegistro?.()
  limpiarEsperaInicio()
  terminarGuardadoExterno(false)
  liberarDescarga()
})

function pedirCierre() {
  if (!modificado.value) {
    visible.value = false
    return
  }
  confirm.require({
    header: 'Cambios sin guardar',
    message: `El flujograma de «${props.ciclo.nombre}» tiene cambios sin guardar. Si cierras ahora, se pierden.`,
    icon: 'pi pi-exclamation-triangle',
    acceptProps: { label: 'Cerrar sin guardar', severity: 'danger', outlined: true },
    rejectProps: { label: 'Seguir dibujando' },
    accept: () => {
      modificado.value = false
      visible.value = false
    },
  })
}

/** Cerrar con la X o con Escape pasa por la misma confirmación. */
const visibleDialogo = computed({
  get: () => visible.value,
  set: (abierto) => {
    if (!abierto) pedirCierre()
  },
})

function reintentar() {
  if (ultimoPng.value) void guardarPng(ultimoPng.value, salirTrasGuardar)
}
</script>

<template>
  <Dialog
    v-model:visible="visibleDialogo"
    modal
    :draggable="false"
    :header="`Flujograma de «${ciclo.nombre}»`"
    class="editor-flujograma w-[min(96vw,1400px)]"
    content-class="flex flex-col gap-3"
  >
    <p class="text-xs texto-secundario -mt-2">
      Se guarda como imagen PNG con el diagrama adentro: se ve en cualquier lado y se vuelve a abrir acá para editarlo.
      Para terminar, usa «Guardar y salir» arriba a la derecha.
    </p>

    <Message v-if="errorGuardar" severity="error" :closable="false" data-testid="error-guardar">
      <div class="flex flex-col gap-2">
        <span>No se guardó el flujograma: {{ errorGuardar }} El dibujo sigue abierto.</span>
        <div class="flex flex-wrap items-center gap-3">
          <Button
            :label="comoArchivoNuevo ? 'Guardar como archivo nuevo' : 'Volver a intentar'"
            icon="pi pi-refresh"
            size="small"
            :loading="guardando"
            data-testid="reintentar-flujograma"
            @click="reintentar"
          />
          <a
            v-if="urlDescarga"
            :href="urlDescarga"
            :download="nombre"
            class="text-sm font-medium text-primary-700 dark:text-primary-300 underline"
            data-testid="descargar-png"
          >
            Descargar el PNG
          </a>
        </div>
      </div>
    </Message>

    <Message v-if="estado === 'no-editable'" severity="warn" :closable="false" data-testid="no-editable">
      Este PNG no se hizo con el editor de flujogramas: no lleva el diagrama adentro y no se puede abrir acá. Sube una
      versión nueva o dibuja uno nuevo.
    </Message>
    <ErrorDeCarga
      v-else-if="estado === 'error-carga' || estado === 'sin-editor'"
      :consulta="consultaCarga"
      :mensaje="mensajeCarga"
      data-testid="error-editor"
    />

    <div v-else class="editor-flujograma-marco">
      <div v-if="estado === 'abriendo'" class="editor-flujograma-cargando" aria-live="polite">
        <ProgressSpinner style="width: 2rem; height: 2rem" stroke-width="5" />
        <span class="text-sm texto-secundario">Abriendo el editor…</span>
      </div>
      <iframe
        v-if="src"
        :key="claveIframe"
        ref="iframe"
        :src="src"
        :title="`Editor de flujogramas, ciclo ${ciclo.nombre}`"
        class="editor-flujograma-iframe"
        data-testid="iframe-drawio"
      />
    </div>
  </Dialog>
</template>
