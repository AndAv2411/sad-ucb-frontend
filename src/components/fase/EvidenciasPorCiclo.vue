<script setup lang="ts">
import { useRouter } from 'vue-router'
import { computed, onBeforeUnmount, onMounted, reactive, ref, toRef } from 'vue'
import { RouterLink } from 'vue-router'
import Card from 'primevue/card'
import Button from 'primevue/button'
import Message from 'primevue/message'
import Tag from 'primevue/tag'
import Dialog from 'primevue/dialog'
import InputText from 'primevue/inputtext'
import { MAX_NOMBRE_CICLO, maximo } from '@/schemas/limites'
import Textarea from 'primevue/textarea'
import { useConfirm } from 'primevue/useconfirm'
import EsqueletoLista from '@/components/esqueleto/EsqueletoLista.vue'
import ErrorDeCarga from '@/components/ErrorDeCarga.vue'
import EstadoVacio from '@/components/EstadoVacio.vue'
import DialogoSubirArchivo from '@/components/fase/DialogoSubirArchivo.vue'
import VersionesArchivo from '@/components/fase/VersionesArchivo.vue'
import PreguntasCuestionario from '@/components/fase/PreguntasCuestionario.vue'
import AgregarDesdeBanco from '@/components/fase/AgregarDesdeBanco.vue'
import EditorFlujograma from '@/components/fase/EditorFlujograma.vue'
import RevisionFlujograma from '@/components/fase/RevisionFlujograma.vue'
import EntendimientoCiclo from '@/components/fase/EntendimientoCiclo.vue'
import ArchivoItem from '@/components/archivos/ArchivoItem.vue'
import ZonaSubida from '@/components/archivos/ZonaSubida.vue'
import {
  useCiclos,
  useCrearCiclo,
  useActualizarCiclo,
  useBorrarCiclo,
} from '@/composables/useCiclos'
import { useEvidencias, useSubirEvidencia, useBorrarEvidencia } from '@/composables/useEvidencias'
import { usePreguntasCuestionario } from '@/composables/usePreguntasCuestionario'
import { useFlujogramas } from '@/composables/useFlujogramas'
import { preguntasPorCiclo, resumirPreguntas, textoResumen } from '@/lib/cuestionario'
import { useIndiceFases } from '@/composables/useFases'
import { useMiembros } from '@/composables/useProyectos'
import { useAuthStore } from '@/stores/auth'
import { esAutorDeEvidencia, mensajeBorrarEvidencia } from '@/lib/evidencias'
import {
  armarCiclosConEmparejamiento,
  cicloConElMismoNombre,
  CONTEXTO_PAR,
  type CicloConEstado,
} from '@/lib/ciclos'
import { fasePorCodigo } from '@/lib/fases'
import { descargarEvidencia, type Evidencia } from '@/api/evidencias'
import type { CicloAuditoria } from '@/api/ciclos'
import { mensajeError, mostrarError } from '@/lib/errores'
import { toastExito } from '@/lib/toast'
import { formatearBytes } from '@/lib/formato'
import { MAX_EVIDENCIA_BYTES, MIME_EVIDENCIA } from '@/types/domain'

/**
 * Sub-fases 3.1 (cuestionarios de control interno) y 3.2 (flujogramas), **organizadas por ciclo de
 * negocio** (pedido del usuario, 2026-09-17).
 *
 * Antes la pantalla listaba archivos y tenía un desplegable de ciclo que hacía dos cosas opuestas:
 * filtrar la lista y etiquetar lo que se subía. La unidad real del trabajo es el ciclo —"Ventas"
 * necesita su cuestionario y su flujograma—, así que ahora cada ciclo es un bloque con lo suyo, el
 * botón de subir adentro, y lo que hay del otro lado a la vista.
 *
 * Solo se monta en 3.1 y 3.2. `SubidaEvidencias` sigue sirviendo al resto de las sub-fases y al
 * bloque de documentos de respaldo.
 */
const props = defineProps<{
  proyectoId: number
  faseId: number
  contexto: 'CUESTIONARIO_CI' | 'FLUJOGRAMA'
  /** Fase revisada o aprobada, o quien mira es el administrador sin ser del equipo: no se sube, borra ni toca el catálogo. */
  bloqueado?: boolean
  /** Por qué, en palabras (`avisoArchivosBloqueados`); sin texto no se muestra aviso. */
  avisoBloqueo?: string | null
  /** Gerente, supervisor o socio: aprueban o rechazan las preguntas (3.1, B4) y los flujogramas de cada ciclo (3.2, V63). */
  puedeRevisar?: boolean
}>()

const confirm = useConfirm()
const router = useRouter()
const auth = useAuthStore()

/**
 * Todo lo que cambia entre las dos sub-fases sale del contexto: el par es un hecho del dominio, no
 * algo que cada pantalla deba cablear (así nadie puede emparejar flujogramas contra flujogramas).
 */
const ES_CUESTIONARIO = computed(() => props.contexto === 'CUESTIONARIO_CI')
const textos = computed(() =>
  ES_CUESTIONARIO.value
    ? {
        titulo: 'Cuestionarios de control interno',
        subir: 'Subir cuestionario',
        propio: 'Cuestionario',
        ajeno: 'Flujograma',
        faltaAjeno: 'Falta el flujograma',
        codigoPar: '3.2',
        nombrePar: 'Flujogramas',
      }
    : {
        titulo: 'Flujogramas',
        subir: 'Subir flujograma',
        propio: 'Flujograma',
        ajeno: 'Cuestionario',
        faltaAjeno: 'Falta el cuestionario',
        codigoPar: '3.1',
        nombrePar: 'Cuestionarios de control interno',
      },
)

const contextoPar = computed(() => CONTEXTO_PAR[props.contexto])

const ciclos = useCiclos(toRef(props, 'proyectoId'))
const propias = useEvidencias(
  toRef(props, 'proyectoId'),
  () => props.contexto,
  toRef(props, 'faseId'),
)
/**
 * Los del otro lado se piden **sin `faseId`**: `CUESTIONARIO_CI` solo existe en la 3.1 y
 * `FLUJOGRAMA` solo en la 3.2, así que filtrar por fase no recortaría nada y ataría el
 * emparejamiento a que el índice de fases ya hubiera cargado.
 */
const ajenas = useEvidencias(toRef(props, 'proyectoId'), contextoPar)

const indice = useIndiceFases(toRef(props, 'proyectoId'))
/** Solo para el enlace a la otra sub-fase: su id no se puede adivinar. */
const fasePar = computed(() => fasePorCodigo(indice.data.value, textos.value.codigoPar))

const resumen = computed(() =>
  armarCiclosConEmparejamiento(ciclos.data.value, propias.data.value, ajenas.data.value, {
    lado: ES_CUESTIONARIO.value ? 'propias' : 'ajenas',
    aprobadasPorCiclo: aprobadasPorCiclo.value,
  }),
)

const { data: miembros } = useMiembros(toRef(props, 'proyectoId'))
function nombreDe(usuarioId: number): string {
  return miembros.value?.find((m) => m.usuarioId === usuarioId)?.nombre ?? `Usuario #${usuarioId}`
}

/*
 * En la 3.2 las etiquetas de los ciclos dependen también de las preguntas aprobadas de la 3.1 (y para pedirlas hace falta
 * el índice de fases): se espera a las dos, para que un ciclo completo no figure un instante «sin cuestionario»
 * (revisión de código, 2026-10-06). Si alguna falla, no se espera más: el aviso de error lo dice.
 */
const cargando = computed(
  () =>
    ciclos.isPending.value ||
    propias.isPending.value ||
    (!ES_CUESTIONARIO.value && (indice.isPending.value || (faseDePreguntas.value > 0 && preguntas.isPending.value))),
)

/**
 * Las preguntas del cuestionario (B4, backend V48): en la 3.1, cada ciclo con las suyas encima de sus archivos. Se
 * piden las de toda la sub-fase de una vez y se reparten por ciclo. En la 3.2 se piden las de la 3.1 emparejada, sin
 * mostrarlas: borrar un ciclo desde acá también las borra, y la confirmación tiene que decirlo.
 */
const faseDePreguntas = computed(() => (ES_CUESTIONARIO.value ? props.faseId : (fasePar.value?.id ?? 0)))
const preguntas = usePreguntasCuestionario(faseDePreguntas, () => faseDePreguntas.value > 0)
const preguntasDelCiclo = computed(() => preguntasPorCiclo(preguntas.data.value ?? []))
const resumenPreguntas = computed(() => textoResumen(resumirPreguntas(preguntas.data.value ?? [])))
/** Las sin ciclo (V58): su sección aparte de la 3.1. No emparejan con nada en la 3.2. */
const preguntasSinCiclo = computed(() => preguntasDelCiclo.value.get(null) ?? [])
/** Las aprobadas cuentan como el cuestionario del ciclo (decisión del autor, 2026-10-06): en la 3.1 y en la 3.2. */
const aprobadasPorCiclo = computed(() => {
  const mapa = new Map<number, number>()
  for (const [cicloId, lista] of preguntasDelCiclo.value) {
    if (cicloId === null) continue
    const n = lista.filter((p) => p.estado === 'APROBADA').length
    if (n) mapa.set(cicloId, n)
  }
  return mapa
})

// --- Banco de preguntas (V57, V58) ------------------------------------------

/**
 * Un solo popup para toda la 3.1: se abre desde el aviso de arriba (sin destino elegido) o desde el botón de un ciclo
 * o de las preguntas sin ciclo (con ese destino). El destino se puede cambiar en el popup.
 */
const bancoAbierto = ref(false)
const bancoDestino = ref<number | null | undefined>(undefined)
const ciclosDelProyecto = computed(() => (ciclos.data.value ?? []).map((c) => ({ id: c.id, nombre: c.nombre })))
function abrirBanco(destino: number | null | undefined) {
  bancoDestino.value = destino
  bancoAbierto.value = true
}

// --- Subida ----------------------------------------------------------------

const subir = useSubirEvidencia()
const borrar = useBorrarEvidencia()
const errorArchivo = ref('')
const accept = MIME_EVIDENCIA.join(',')

/**
 * Un solo input para toda la pantalla, en vez de uno por ciclo: el ciclo elegido se guarda acá
 * antes de abrir el selector de archivos. Es el punto donde un descuido mandaría el archivo al
 * ciclo equivocado, así que tiene test propio.
 */
const cicloDestino = ref<number | null>(null)
/** El archivo elegido y ya validado, esperando la descripción (2026-09-22). `null` = diálogo cerrado. */
const archivoPendiente = ref<File | null>(null)

/**
 * Lo elegido o lo soltado en la zona de subida de un ciclo (2026-10-02): cada ciclo tiene la suya, así que el destino
 * llega con el archivo. Se valida acá, porque lo que se suelta no pasa por el `accept` del selector.
 */
function recibirArchivo(cicloId: number, archivo: File) {
  cicloDestino.value = cicloId
  errorArchivo.value = ''
  if (archivo.size > MAX_EVIDENCIA_BYTES) {
    errorArchivo.value = `El archivo pesa ${formatearBytes(archivo.size)}. El máximo es 25 MB.`
    return
  }
  if (archivo.type && !MIME_EVIDENCIA.includes(archivo.type as (typeof MIME_EVIDENCIA)[number])) {
    errorArchivo.value = 'Formato no permitido. Se aceptan PDF, imágenes, Word y Excel.'
    return
  }

  archivoPendiente.value = archivo
}

async function onSubir(descripcion: string) {
  const archivo = archivoPendiente.value
  if (!archivo || cicloDestino.value == null) return
  try {
    await subir.mutateAsync({
      archivo,
      faseId: props.faseId,
      contexto: props.contexto,
      cicloId: cicloDestino.value,
      descripcion,
    })
    archivoPendiente.value = null
    toastExito(`Se subió ${archivo.name}.`, 'Archivo cargado')
  } catch (e) {
    // El diálogo queda abierto, con lo escrito, para poder reintentar.
    mostrarError(e)
  }
}

async function onDescargar(evidencia: Evidencia) {
  try {
    await descargarEvidencia(evidencia)
  } catch (e) {
    mostrarError(e)
  }
}

function onBorrarArchivo(evidencia: Evidencia) {
  confirm.require({
    header: 'Eliminar archivo',
    message: mensajeBorrarEvidencia(evidencia),
    icon: 'pi pi-exclamation-triangle',
    acceptProps: { label: 'Eliminar', severity: 'danger' },
    rejectProps: { label: 'Cancelar', text: true, severity: 'secondary' },
    accept: async () => {
      try {
        await borrar.mutateAsync(evidencia.id)
        toastExito('Archivo eliminado.')
      } catch (e) {
        mostrarError(e)
      }
    },
  })
}

// --- Editor de flujogramas (3.2, B4b) ----------------------------------------

/**
 * Qué se está dibujando: un flujograma nuevo del ciclo (`evidencia: null`) o uno ya subido. Solo en la 3.2. Un PNG que
 * no salió del editor no lleva el diagrama adentro: el editor lo detecta al abrirlo y lo dice.
 */
const enEditor = ref<{ ciclo: CicloAuditoria; evidencia: Evidencia | null } | null>(null)

/** La revisión del flujograma de cada ciclo (V63, P8): solo en la 3.2. */
const flujogramas = useFlujogramas(
  () => props.faseId,
  () => !ES_CUESTIONARIO.value,
)
const revisionDe = computed(() => new Map((flujogramas.data.value ?? []).map((f) => [f.cicloId, f])))
const editorVisible = computed({
  get: () => enEditor.value !== null,
  set: (abierto) => {
    if (!abierto) enEditor.value = null
  },
})
const esPng = (e: Evidencia) => e.tipoMime === 'image/png'

/**
 * En el celular el editor de draw.io abre, pero con datos móviles va muy lento y en esa pantalla no se puede usar bien
 * (piloto, 2026-10-22): ahí no se ofrece, y en su lugar se indica subir la foto del flujograma en papel, como la guía.
 */
const consultaCelular = window.matchMedia?.('(max-width: 767px)')
const enCelular = ref(consultaCelular?.matches ?? false)
const alCambiarAncho = (e: MediaQueryListEvent) => (enCelular.value = e.matches)
onMounted(() => consultaCelular?.addEventListener?.('change', alCambiarAncho))
onBeforeUnmount(() => consultaCelular?.removeEventListener?.('change', alCambiarAncho))

// --- Catálogo de ciclos ----------------------------------------------------

const crearCiclo = useCrearCiclo(toRef(props, 'proyectoId'))
const actualizarCiclo = useActualizarCiclo(toRef(props, 'proyectoId'))
const borrarCiclo = useBorrarCiclo(toRef(props, 'proyectoId'))

const dialogoCiclo = ref(false)
/** `null` = alta; con un ciclo, se está renombrando. */
const cicloEnEdicion = ref<CicloAuditoria | null>(null)
const formCiclo = reactive({ nombre: '', descripcion: '' })
const errorCiclo = ref('')

function abrirNuevoCiclo() {
  cicloEnEdicion.value = null
  formCiclo.nombre = ''
  formCiclo.descripcion = ''
  errorCiclo.value = ''
  dialogoCiclo.value = true
}

function abrirEdicionCiclo(ciclo: CicloAuditoria) {
  cicloEnEdicion.value = ciclo
  formCiclo.nombre = ciclo.nombre
  // El PUT reemplaza el registro entero: sin sembrar la descripción, renombrar la borraría.
  formCiclo.descripcion = ciclo.descripcion ?? ''
  errorCiclo.value = ''
  dialogoCiclo.value = true
}

async function guardarCiclo() {
  const nombre = formCiclo.nombre.trim()
  if (!nombre) {
    errorCiclo.value = 'Escribe un nombre para el ciclo.'
    return
  }
  if (nombre.length > MAX_NOMBRE_CICLO) {
    errorCiclo.value = maximo(MAX_NOMBRE_CICLO)
    return
  }
  // Sin mayúsculas, tildes ni espacios de más: «compras» y «Cómpras» son el mismo ciclo (el backend responde 409).
  const repetido = cicloConElMismoNombre(ciclos.data.value ?? [], nombre, cicloEnEdicion.value?.id)
  if (repetido) {
    errorCiclo.value = `Ya hay un ciclo «${repetido.nombre}» en el proyecto.`
    return
  }
  errorCiclo.value = ''
  const body = { nombre, descripcion: formCiclo.descripcion.trim() || null }
  try {
    if (cicloEnEdicion.value) {
      await actualizarCiclo.mutateAsync({ id: cicloEnEdicion.value.id, body })
      toastExito(`El ciclo ahora se llama "${nombre}".`, 'Ciclo actualizado')
    } else {
      await crearCiclo.mutateAsync(body)
      toastExito(`Se creó el ciclo "${nombre}".`, 'Ciclo creado')
    }
    dialogoCiclo.value = false
  } catch (e) {
    // Inline: el caso típico es el 409 por nombre repetido, que se corrige sin cerrar el diálogo.
    errorCiclo.value = mensajeError(e)
  }
}

function confirmarBorradoCiclo(c: CicloConEstado) {
  const archivos = c.propias.length + c.ajenas.length
  const queda = archivos
    ? `Los ${archivos} archivo(s) de este ciclo no se borran: quedan sin ciclo y dejan de emparejarse. `
    : ''
  // Las preguntas sí se borran con el ciclo (V48): sin ciclo no tienen dónde mostrarse.
  const cuantas = preguntasDelCiclo.value.get(c.ciclo.id)?.length ?? 0
  const sePierden = cuantas
    ? `${cuantas === 1 ? 'Su pregunta del cuestionario' : `Sus ${cuantas} preguntas del cuestionario`} de la 3.1 ${cuantas === 1 ? 'se elimina' : 'se eliminan'} con el ciclo. `
    : ''
  confirm.require({
    header: `Eliminar el ciclo "${c.ciclo.nombre}"`,
    message: `${sePierden}${queda}El ciclo también desaparece de ${textos.value.nombrePar}, porque el catálogo es del proyecto.`,
    icon: 'pi pi-exclamation-triangle',
    acceptProps: { label: 'Eliminar ciclo', severity: 'danger' },
    rejectProps: { label: 'Cancelar', text: true, severity: 'secondary' },
    accept: async () => {
      try {
        await borrarCiclo.mutateAsync(c.ciclo.id)
        toastExito(`Se eliminó el ciclo "${c.ciclo.nombre}".`)
      } catch (e) {
        mostrarError(e)
      }
    },
  })
}

const ETIQUETA_ESTADO = computed(() => ({
  COMPLETO: { texto: 'Completo', severidad: 'success' },
  SOLO_PROPIA: { texto: textos.value.faltaAjeno, severidad: 'warn' },
  SOLO_AJENA: { texto: `Falta ${textos.value.propio.toLowerCase()}`, severidad: 'warn' },
  VACIO: { texto: 'Sin cuestionario ni flujograma', severidad: 'secondary' },
}))
</script>

<template>
  <Card>
    <template #title>
      <div class="flex flex-wrap items-center justify-between gap-2">
        <span><i class="titulo-icono pi pi-paperclip" aria-hidden="true" />{{ textos.titulo }}</span>
        <Button
          v-if="!bloqueado"
          label="Nuevo ciclo"
          icon="pi pi-plus"
          size="small"
          outlined
          @click="abrirNuevoCiclo"
        />
      </div>
    </template>

    <template #content>
      <!--
        El banco de preguntas (V57), destacado (pedido del autor, 2026-10-09): preguntas ya redactadas que se copian a
        un ciclo o sin ciclo. Aparece aunque el proyecto todavía no tenga ciclos.
      -->
      <!-- El llenado (V62, P7): responder las aprobadas y descargarlo. Con la 3.1 bloqueada se puede entrar a leerlo. -->
      <div v-if="ES_CUESTIONARIO" class="aviso-banco aviso-llenado mb-4" data-testid="aviso-llenado">
        <span class="aviso-banco-icono" aria-hidden="true"><i class="pi pi-check-square" /></span>
        <div class="min-w-0 flex-1">
          <p class="aviso-banco-titulo">Llenar el cuestionario</p>
          <p class="text-sm texto-secundario">
            Responde Sí, No o No aplica a las preguntas aprobadas, con observaciones por sección, y descárgalo en Word.
          </p>
        </div>
        <Button
          :label="bloqueado ? 'Ver el cuestionario' : 'Llenar el cuestionario'"
          :icon="bloqueado ? 'pi pi-eye' : 'pi pi-pen-to-square'"
          outlined
          data-testid="abrir-llenado"
          @click="router.push({ name: 'llenado-cuestionario', params: { id: proyectoId, faseId } })"
        />
      </div>

      <div v-if="ES_CUESTIONARIO && !bloqueado" class="aviso-banco mb-4" data-testid="aviso-banco">
        <span class="aviso-banco-icono" aria-hidden="true"><i class="pi pi-list-check" /></span>
        <div class="min-w-0 flex-1">
          <p class="aviso-banco-titulo">Banco de preguntas de control interno</p>
          <p class="text-sm texto-secundario">
            Agrega preguntas ya redactadas a cualquiera de tus ciclos, o sin ciclo, en vez de escribirlas.
          </p>
        </div>
        <Button
          label="Agregar desde el banco"
          icon="pi pi-plus"
          data-testid="abrir-banco"
          @click="abrirBanco(undefined)"
        />
      </div>

      <EsqueletoLista v-if="cargando" :filas="3" :con-avatar="false" />

      <ErrorDeCarga
        v-else-if="ciclos.isError.value"
        :consulta="ciclos"
        mensaje="No se pudieron cargar los ciclos."
      />

      <ErrorDeCarga
        v-else-if="propias.isError.value"
        :consulta="propias"
        mensaje="No se pudieron cargar los archivos."
      />

      <!--
        El vacío es "no hay nada que mostrar", no "no hay ciclos": si el catálogo quedó vacío pero
        hay archivos sueltos (por ejemplo al borrar el ciclo que los tenía), esconderlos los haría
        desaparecer de la vista aunque sigan guardados.
      -->
      <EstadoVacio
        v-else-if="!resumen.total && !resumen.sinCiclo.length"
        icono="pi pi-sitemap"
        titulo="Todavía no hay ciclos de auditoría"
        detalle="Un ciclo es un proceso de la entidad auditada: compras, ventas, nómina. Crea el primero y sube ahí su archivo; el del mismo ciclo en la otra sub-fase se empareja solo."
        compacto
      >
        <Button
          v-if="!bloqueado"
          label="Crear el primer ciclo"
          icon="pi pi-plus"
          @click="abrirNuevoCiclo"
        />
      </EstadoVacio>

      <div v-else class="flex flex-col gap-4 mt-1">
        <p class="text-sm texto-secundario" aria-live="polite">
          <template v-if="resumen.total">
            {{ resumen.completos }} de {{ resumen.total }}
            {{ resumen.total === 1 ? 'ciclo tiene' : 'ciclos tienen' }} cuestionario y flujograma.
            <template v-if="ES_CUESTIONARIO && resumenPreguntas"> Preguntas: {{ resumenPreguntas }}.</template>
          </template>
          <template v-else>
            No hay ciclos de auditoría todavía. Crea uno para organizar estos archivos.
          </template>

        </p>

        <Message v-if="bloqueado && avisoBloqueo" severity="info" :closable="false" size="small" data-testid="aviso-bloqueo">
          {{ avisoBloqueo }}
        </Message>

        <Message v-if="errorArchivo" severity="error" :closable="false" size="small">
          {{ errorArchivo }}
        </Message>

        <!--
          También en la 3.2 (revisión de código, 2026-10-06): ahí las preguntas aprobadas de la 3.1 cuentan como el
          cuestionario del ciclo, y si no cargan, un ciclo completo figuraría sin cuestionario sin que nadie se entere.
        -->
        <ErrorDeCarga
          v-if="preguntas.isError.value"
          :consulta="preguntas"
          :mensaje="
            ES_CUESTIONARIO
              ? 'No se pudieron cargar las preguntas del cuestionario.'
              : 'No se pudieron cargar las preguntas de la 3.1: un ciclo con preguntas aprobadas puede figurar sin cuestionario.'
          "
        />

        <section
          v-for="c in resumen.ciclos"
          :key="c.ciclo.id"
          :aria-labelledby="`ciclo-${c.ciclo.id}`"
          class="ficha-ciclo @container flex flex-col gap-3"
          :class="`ciclo-${c.estado}`"
        >
          <div class="flex flex-wrap items-center justify-between gap-2">
            <div class="flex flex-wrap items-center gap-2 min-w-0">
              <h3
                :id="`ciclo-${c.ciclo.id}`"
                class="flex items-center gap-2 font-bold text-surface-900 dark:text-surface-0 truncate"
              >
                <i class="pi pi-sitemap text-sm text-primary-700 dark:text-primary-300" aria-hidden="true" />
                {{ c.ciclo.nombre }}
              </h3>
              <!-- El estado va en palabras, no solo en color. -->
              <Tag
                :value="ETIQUETA_ESTADO[c.estado].texto"
                :severity="ETIQUETA_ESTADO[c.estado].severidad"
                class="text-xs"
              />
            </div>
            <div v-if="!bloqueado" class="flex items-center gap-1 shrink-0">
              <Button
                icon="pi pi-pencil"
                text
                rounded
                size="small"
                severity="secondary"
                :aria-label="`Renombrar el ciclo ${c.ciclo.nombre}`"
                v-tooltip.top="'Renombrar'"
                @click="abrirEdicionCiclo(c.ciclo)"
              />
              <Button
                icon="pi pi-trash"
                text
                rounded
                size="small"
                severity="danger"
                :aria-label="`Eliminar el ciclo ${c.ciclo.nombre}`"
                v-tooltip.top="'Eliminar ciclo'"
                @click="confirmarBorradoCiclo(c)"
              />
            </div>
          </div>

          <p
            v-if="c.ciclo.descripcion"
            class="text-xs texto-secundario -mt-1"
          >
            {{ c.ciclo.descripcion }}
          </p>

          <!-- La narrativa del proceso y la prueba de recorrido del ciclo (V70, NIA 315), junto a su flujograma. -->
          <EntendimientoCiclo v-if="!ES_CUESTIONARIO" :fase-id="faseId" :ciclo="c.ciclo" :bloqueado="bloqueado" />

          <PreguntasCuestionario
            v-if="ES_CUESTIONARIO && preguntas.isSuccess.value"
            :fase-id="faseId"
            :ciclo="c.ciclo"
            :preguntas="preguntasDelCiclo.get(c.ciclo.id) ?? []"
            :bloqueado="bloqueado"
            :puede-revisar="puedeRevisar"
            @abrir-banco="abrirBanco"
          />

          <div class="grid gap-4 @md:grid-cols-2">
            <!-- Lo de esta sub-fase: es lo único que se puede tocar desde acá. -->
            <div class="flex flex-col gap-2 min-w-0">
              <h4
                class="text-xs font-medium uppercase tracking-wide texto-secundario"
              >
                {{ textos.propio }}
                <span v-if="c.propias.length > 1">({{ c.propias.length }} archivos)</span>
              </h4>

              <ul v-if="c.propias.length" class="flex flex-col gap-2">
                <ArchivoItem
                  v-for="archivo in c.propias"
                  :key="archivo.id"
                  :nombre="archivo.nombreArchivo"
                  :mime="archivo.tipoMime"
                  :descripcion="archivo.descripcion"
                  :tamano-bytes="archivo.tamanoBytes"
                  :autor="nombreDe(archivo.subidoPor)"
                  :fecha="archivo.subidoEn"
                >
                  <template #acciones>
                    <VersionesArchivo
                      :evidencia="archivo"
                      :proyecto-id="proyectoId"
                      :bloqueado="bloqueado"
                    />
                    <Button
                      v-if="!ES_CUESTIONARIO && !bloqueado && esPng(archivo) && !enCelular"
                      icon="pi pi-pen-to-square"
                      text
                      rounded
                      size="small"
                      :aria-label="`Editar ${archivo.nombreArchivo} en el editor de flujogramas`"
                      v-tooltip.top="'Editar el diagrama'"
                      data-testid="editar-flujograma"
                      @click="enEditor = { ciclo: c.ciclo, evidencia: archivo }"
                    />
                    <Button
                      icon="pi pi-download"
                      text
                      rounded
                      size="small"
                      :aria-label="`Descargar ${archivo.nombreArchivo}`"
                      v-tooltip.top="'Descargar'"
                      @click="onDescargar(archivo)"
                    />
                    <Button
                      v-if="!bloqueado && esAutorDeEvidencia(archivo, auth.usuario?.id)"
                      icon="pi pi-trash"
                      text
                      rounded
                      size="small"
                      severity="danger"
                      :aria-label="`Eliminar ${archivo.nombreArchivo}`"
                      v-tooltip.top="'Eliminar'"
                      @click="onBorrarArchivo(archivo)"
                    />
                  </template>
                </ArchivoItem>
              </ul>

              <p v-else-if="bloqueado" class="text-sm texto-secundario">
                Todavía no se subió nada en este ciclo.
              </p>

              <ZonaSubida
                v-if="!bloqueado"
                :accept="accept"
                :texto="c.propias.length ? 'Arrastra otro archivo acá' : `Arrastra ${textos.propio.toLowerCase()} acá`"
                detalle="PDF, imagen, Word o Excel. Hasta 25 MB."
                :cargando="subir.isPending.value && cicloDestino === c.ciclo.id"
                :etiqueta-accesible="`${textos.subir} al ciclo ${c.ciclo.nombre}`"
                compacta
                @elegir="(archivo: File) => recibirArchivo(c.ciclo.id, archivo)"
              />
              <Button
                v-if="!ES_CUESTIONARIO && !bloqueado && !enCelular"
                label="Dibujar flujograma"
                icon="pi pi-sitemap"
                size="small"
                outlined
                class="self-start"
                data-testid="dibujar-flujograma"
                @click="enEditor = { ciclo: c.ciclo, evidencia: null }"
              />
              <p
                v-else-if="!ES_CUESTIONARIO && !bloqueado"
                class="text-sm texto-secundario"
                data-testid="flujograma-en-celular"
              >
                Para dibujar el flujograma usa una computadora; desde el celular, sube una foto del flujograma hecho en
                papel.
              </p>
            </div>

            <!-- Lo de la otra sub-fase, para saber si el ciclo ya está completo. Solo lectura. -->
            <div
              class="flex flex-col gap-2 min-w-0 @md:border-l @md:border-surface-200 @md:dark:border-surface-700 @md:pl-4"
            >
              <h4
                class="text-xs font-medium uppercase tracking-wide texto-secundario"
              >
                {{ textos.ajeno }} (en {{ textos.codigoPar }})
              </h4>
              <!-- En la 3.2, las preguntas aprobadas de la 3.1 también son el cuestionario del ciclo. -->
              <p
                v-if="!ES_CUESTIONARIO && c.preguntasAprobadas"
                class="text-sm text-surface-700 dark:text-surface-200"
                data-testid="preguntas-aprobadas-par"
              >
                <i class="pi pi-check-circle text-xs text-green-600 dark:text-green-400 mr-1" aria-hidden="true" />
                {{ c.preguntasAprobadas === 1 ? '1 pregunta aprobada' : `${c.preguntasAprobadas} preguntas aprobadas` }}
              </p>
              <ul v-if="c.ajenas.length" class="flex flex-col gap-1">
                <li
                  v-for="archivo in c.ajenas"
                  :key="archivo.id"
                  class="text-sm break-all text-surface-700 dark:text-surface-200"
                  :title="archivo.nombreArchivo"
                >
                  <i
                    class="pi pi-check-circle text-xs text-green-600 dark:text-green-400 mr-1"
                    aria-hidden="true"
                  />
                  {{ archivo.nombreArchivo }}
                </li>
              </ul>
              <p v-else-if="ES_CUESTIONARIO || !c.preguntasAprobadas" class="text-sm texto-secundario">
                Todavía no hay {{ textos.ajeno.toLowerCase() }} de este ciclo.
              </p>
              <RouterLink
                v-if="fasePar"
                :to="{ name: 'fase', params: { id: proyectoId, faseId: fasePar.id } }"
                class="inline-block py-1 -my-1 text-sm text-primary-600 dark:text-primary-400 hover:underline self-start"
              >
                Ver en {{ textos.codigoPar }} {{ textos.nombrePar }}
              </RouterLink>
            </div>
          </div>

          <!--
            El flujograma del ciclo se aprueba o se rechaza (V63, P8), como las preguntas de la 3.1. Va después de los
            archivos y del cuestionario (2026-11-18, pedido del autor): primero se ve qué se revisa. Fuera de las dos
            columnas, a todo el ancho: en la de la derecha quedaba bajo el título de la otra sub-fase, que es de solo
            lectura. Sin clase propia: el componente tiene dos raíces (el recuadro y su diálogo) y no la heredaría; el
            espacio lo da el `gap` de la ficha.
          -->
          <RevisionFlujograma
            v-if="!ES_CUESTIONARIO && c.propias.length"
            :fase-id="faseId"
            :ciclo="c.ciclo"
            :evidencia-ids="c.propias.map((e) => e.id)"
            :revision="revisionDe.get(c.ciclo.id)"
            :puede-revisar="puedeRevisar"
            :bloqueado="bloqueado"
          />
        </section>

        <!--
          Archivos que se subieron sin elegir ciclo (o cuyo ciclo se borró). No hay endpoint para
          reasignarles uno, así que el texto dice lo que de verdad se puede hacer.
        -->
        <section
          v-if="resumen.sinCiclo.length"
          aria-labelledby="sin-ciclo"
          class="rounded-lg border border-dashed border-surface-300 dark:border-surface-700 p-4 flex flex-col gap-2"
        >
          <h3 id="sin-ciclo" class="text-sm font-semibold text-surface-900 dark:text-surface-0">
            Archivos sin ciclo ({{ resumen.sinCiclo.length }})
          </h3>
          <p class="text-xs texto-secundario">
            Se subieron sin elegir un ciclo, así que no se emparejan con {{ textos.nombrePar }}. Si
            los necesitas emparejados, vuelve a subirlos dentro de un ciclo y elimina estos.
          </p>
          <ul class="flex flex-col gap-2">
            <ArchivoItem
              v-for="archivo in resumen.sinCiclo"
              :key="archivo.id"
              :nombre="archivo.nombreArchivo"
              :mime="archivo.tipoMime"
              :descripcion="archivo.descripcion"
              :tamano-bytes="archivo.tamanoBytes"
              :autor="nombreDe(archivo.subidoPor)"
              :fecha="archivo.subidoEn"
            >
              <template #acciones>
                <VersionesArchivo
                  :evidencia="archivo"
                  :proyecto-id="proyectoId"
                  :bloqueado="bloqueado"
                />
                <Button
                  icon="pi pi-download"
                  text
                  rounded
                  size="small"
                  :aria-label="`Descargar ${archivo.nombreArchivo}`"
                  @click="onDescargar(archivo)"
                />
                <Button
                  v-if="!bloqueado && esAutorDeEvidencia(archivo, auth.usuario?.id)"
                  icon="pi pi-trash"
                  text
                  rounded
                  size="small"
                  severity="danger"
                  :aria-label="`Eliminar ${archivo.nombreArchivo}`"
                  @click="onBorrarArchivo(archivo)"
                />
              </template>
            </ArchivoItem>
          </ul>
        </section>
      </div>

      <!--
        Las preguntas sin ciclo (V58, decisión del autor del 2026-10-09): se agregan del banco o se escriben acá, y se
        revisan igual. Como los archivos sin ciclo, van aparte; con la sub-fase firmada se ven solo si hay alguna.
      -->
      <section
        v-if="ES_CUESTIONARIO && !cargando && preguntas.isSuccess.value && (!bloqueado || preguntasSinCiclo.length)"
        aria-labelledby="preguntas-sin-ciclo"
        class="mt-4 flex flex-col gap-2 rounded-lg border border-dashed border-surface-300 p-4 dark:border-surface-700"
        data-testid="seccion-sin-ciclo"
      >
        <h3 id="preguntas-sin-ciclo" class="text-sm font-semibold text-surface-900 dark:text-surface-0">
          Preguntas sin ciclo
          <span v-if="preguntasSinCiclo.length">({{ preguntasSinCiclo.length }})</span>
        </h3>
        <p class="text-xs texto-secundario">Preguntas del cuestionario que no son de un ciclo en particular.</p>
        <PreguntasCuestionario
          :fase-id="faseId"
          :ciclo="null"
          :preguntas="preguntasSinCiclo"
          :bloqueado="bloqueado"
          :puede-revisar="puedeRevisar"
          @abrir-banco="abrirBanco"
        />
      </section>
    </template>
  </Card>

  <AgregarDesdeBanco
    v-if="ES_CUESTIONARIO && !bloqueado"
    v-model:visible="bancoAbierto"
    :fase-id="faseId"
    :ciclos="ciclosDelProyecto"
    :preguntas="preguntas.data.value ?? []"
    :destino-inicial="bancoDestino"
  />

  <EditorFlujograma
    v-if="enEditor"
    v-model:visible="editorVisible"
    :fase-id="faseId"
    :ciclo="enEditor.ciclo"
    :evidencia="enEditor.evidencia"
  />

  <DialogoSubirArchivo
    v-model:archivo="archivoPendiente"
    :subiendo="subir.isPending.value"
    @subir="onSubir"
  />

  <Dialog
    v-model:visible="dialogoCiclo"
    modal
    :header="cicloEnEdicion ? 'Renombrar ciclo' : 'Nuevo ciclo de auditoría'"
    class="w-[min(28rem,92vw)]"
  >
    <form class="flex flex-col gap-4 pt-1" @submit.prevent="guardarCiclo">
      <Message v-if="errorCiclo" severity="error" size="small">{{ errorCiclo }}</Message>

      <div class="flex flex-col gap-1.5">
        <label for="cicloNombre" class="text-sm font-medium">Nombre</label>
        <InputText
          id="cicloNombre"
          v-model="formCiclo.nombre"
          autofocus
          fluid
          :maxlength="MAX_NOMBRE_CICLO"
          placeholder="Compras, Ventas, Nómina…"
        />
        <p class="text-xs texto-secundario">
          El catálogo es del proyecto: este ciclo también aparece en {{ textos.nombrePar }}.
        </p>
      </div>

      <div class="flex flex-col gap-1.5">
        <label for="cicloDescripcion" class="text-sm font-medium">Descripción (opcional)</label>
        <Textarea
          id="cicloDescripcion"
          v-model="formCiclo.descripcion"
          rows="2"
          auto-resize
          fluid
        />
      </div>
    </form>

    <template #footer>
      <Button label="Cancelar" text severity="secondary" @click="dialogoCiclo = false" />
      <Button
        :label="cicloEnEdicion ? 'Guardar' : 'Crear ciclo'"
        :loading="crearCiclo.isPending.value || actualizarCiclo.isPending.value"
        @click="guardarCiclo"
      />
    </template>
  </Dialog>
</template>
