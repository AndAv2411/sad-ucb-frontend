<script setup lang="ts">
import { computed, reactive, ref, toRef } from 'vue'
import Card from 'primevue/card'
import EsqueletoTabla from '@/components/esqueleto/EsqueletoTabla.vue'
import Button from 'primevue/button'
import Message from 'primevue/message'
import DataTable from 'primevue/datatable'
import Column from 'primevue/column'
import { useConfirm } from 'primevue/useconfirm'
import Select from 'primevue/select'
import Dialog from 'primevue/dialog'
import InputText from 'primevue/inputtext'
import Textarea from 'primevue/textarea'
import { useEvidencias, useBorrarEvidencia, useSubirEvidencia } from '@/composables/useEvidencias'
import { useCiclos, useCrearCiclo } from '@/composables/useCiclos'
import { useMiembros } from '@/composables/useProyectos'
import { descargarEvidencia, type Evidencia } from '@/api/evidencias'
import { mensajeError, mostrarError } from '@/lib/errores'
import { toastExito } from '@/lib/toast'
import { formatearFechaHora } from '@/lib/fecha'
import { formatearBytes } from '@/lib/formato'
import { MAX_EVIDENCIA_BYTES, MIME_EVIDENCIA, type ContextoEvidencia } from '@/types/domain'
import ErrorDeCarga from '@/components/ErrorDeCarga.vue'
import EstadoVacio from '@/components/EstadoVacio.vue'

/**
 * Subida genérica de archivos de una sub-fase (Figuras 25/26 y 5.1).
 *
 * El backend acepta PDF, PNG, JPEG, DOC(X) y XLS(X) hasta 25 MB; se valida
 * también acá para no gastar una subida completa en un archivo que va a ser
 * rechazado. Con la fase APROBADO todos estos endpoints responden 409, así que
 * la UI se bloquea en vez de dejar intentar.
 */
const props = defineProps<{
  proyectoId: number
  faseId: number
  contexto: ContextoEvidencia
  titulo: string
  /** Texto de ayuda bajo el título, cuando hace falta explicar qué va acá. */
  descripcion?: string
  /** Fase aprobada: no se puede subir ni borrar. */
  bloqueado?: boolean
  /**
   * Muestra el selector de ciclo de auditoría. Solo lo usan 3.1 y 3.2, que
   * emparejan cuestionario y flujograma del mismo ciclo por `evidencia.cicloId`.
   */
  conCiclo?: boolean
}>()

const confirm = useConfirm()

// Se acota a esta sub-fase: el listado del backend es por proyecto, y sin este
// recorte los documentos de respaldo de una fase se verían en todas las demás.
/**
 * Ciclo seleccionado: filtra el listado **y** etiqueta lo que se sube. `null`
 * es "todos los ciclos" al listar y "sin ciclo" al subir — el `cicloId` es
 * opcional en el backend.
 */
const cicloSeleccionado = ref<number | null>(null)
const ciclos = useCiclos(toRef(props, 'proyectoId'))
const crearCiclo = useCrearCiclo(toRef(props, 'proyectoId'))

const OPCIONES_CICLO = computed(() => [
  { valor: null, etiqueta: 'Todos los ciclos' },
  ...(ciclos.data.value ?? []).map((c) => ({ valor: c.id, etiqueta: c.nombre })),
])

/** Nombre del ciclo de una fila, para la columna del listado. */
function nombreCiclo(cicloId: number | null): string {
  if (!cicloId) return '—'
  return ciclos.data.value?.find((c) => c.id === cicloId)?.nombre ?? `Ciclo #${cicloId}`
}

const evidencias = useEvidencias(
  toRef(props, 'proyectoId'),
  computed<ContextoEvidencia | undefined>(() => props.contexto),
  toRef(props, 'faseId'),
  computed(() => (props.conCiclo ? cicloSeleccionado.value : null)),
)

// --- Alta rápida de ciclo -------------------------------------------------
// El catálogo es del proyecto, así que se puede crear desde 3.1 o desde 3.2
// indistintamente: no hay orden obligatorio entre esas dos sub-fases.
const dialogoCiclo = ref(false)
const nuevoCiclo = reactive({ nombre: '', descripcion: '' })
const errorCiclo = ref('')

function abrirNuevoCiclo() {
  nuevoCiclo.nombre = ''
  nuevoCiclo.descripcion = ''
  errorCiclo.value = ''
  dialogoCiclo.value = true
}

async function guardarCiclo() {
  const nombre = nuevoCiclo.nombre.trim()
  if (!nombre) {
    errorCiclo.value = 'Escribe un nombre para el ciclo.'
    return
  }
  errorCiclo.value = ''
  try {
    const creado = await crearCiclo.mutateAsync({
      nombre,
      descripcion: nuevoCiclo.descripcion.trim() || null,
    })
    dialogoCiclo.value = false
    // Se deja seleccionado: quien lo crea es porque va a subir algo ahí.
    cicloSeleccionado.value = creado.id
    toastExito(`Se creó el ciclo "${creado.nombre}".`, 'Ciclo creado')
  } catch (e) {
    // Inline: el caso típico es el 409 por nombre repetido, que se corrige
    // en este mismo diálogo sin cerrarlo.
    errorCiclo.value = mensajeError(e)
  }
}
const subir = useSubirEvidencia()
const borrar = useBorrarEvidencia()

// `subidoPor` viene solo como id numérico: el nombre se resuelve cruzando
// contra los miembros del proyecto (no hay endpoint que lo devuelva resuelto).
const { data: miembros } = useMiembros(toRef(props, 'proyectoId'))
function nombreDe(usuarioId: number): string {
  return miembros.value?.find((m) => m.usuarioId === usuarioId)?.nombre ?? `Usuario #${usuarioId}`
}

const inputArchivo = ref<HTMLInputElement | null>(null)
const errorArchivo = ref('')

const accept = MIME_EVIDENCIA.join(',')

async function onArchivoElegido(evento: Event) {
  const input = evento.target as HTMLInputElement
  const archivo = input.files?.[0]
  input.value = '' // permite volver a elegir el mismo archivo
  if (!archivo) return

  errorArchivo.value = ''
  if (archivo.size > MAX_EVIDENCIA_BYTES) {
    errorArchivo.value = `El archivo pesa ${formatearBytes(archivo.size)}. El máximo es 25 MB.`
    return
  }
  if (archivo.type && !MIME_EVIDENCIA.includes(archivo.type as (typeof MIME_EVIDENCIA)[number])) {
    errorArchivo.value = 'Formato no permitido. Se aceptan PDF, imágenes, Word y Excel.'
    return
  }

  try {
    await subir.mutateAsync({
      archivo,
      faseId: props.faseId,
      contexto: props.contexto,
      // Solo donde el ciclo tiene sentido; en el resto va sin etiquetar.
      cicloId: props.conCiclo ? cicloSeleccionado.value : null,
    })
    toastExito(`Se subió ${archivo.name}.`, 'Archivo cargado')
  } catch (e) {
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

function onBorrar(evidencia: Evidencia) {
  confirm.require({
    header: 'Eliminar archivo',
    message: `¿Eliminar "${evidencia.nombreArchivo}"? No se puede deshacer.`,
    icon: 'pi pi-exclamation-triangle',
    acceptLabel: 'Eliminar',
    rejectLabel: 'Cancelar',
    acceptProps: { severity: 'danger' },
    rejectProps: { text: true, severity: 'secondary' },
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
</script>

<template>
  <Card>
    <template #title>
      <div class="flex flex-wrap items-center justify-between gap-2">
        <span>{{ titulo }}</span>
        <template v-if="!bloqueado">
          <input
            ref="inputArchivo"
            type="file"
            class="hidden"
            :accept="accept"
            @change="onArchivoElegido"
          />
          <Button
            label="Subir archivo"
            icon="pi pi-upload"
            size="small"
            :loading="subir.isPending.value"
            @click="inputArchivo?.click()"
          />
        </template>
      </div>
    </template>

    <template #content>
      <p class="text-sm text-surface-600 dark:text-surface-400 -mt-2 mb-4">
        <span v-if="descripcion" class="block mb-1">{{ descripcion }}</span>
        PDF, imagen, Word o Excel. Hasta 25 MB por archivo.
      </p>

      <!--
        Selector de ciclo (3.1 y 3.2). Filtra el listado y etiqueta lo que se
        sube: es lo que después permite ver el cuestionario y el flujograma del
        mismo ciclo como pareja.
      -->
      <div v-if="conCiclo" class="@container mb-4">
        <div class="flex flex-col @sm:flex-row gap-2 @sm:items-center">
          <Select
            v-model="cicloSeleccionado"
            :options="OPCIONES_CICLO"
            option-label="etiqueta"
            option-value="valor"
            class="@sm:w-64"
            aria-label="Ciclo de auditoría"
            :loading="ciclos.isPending.value"
          />
          <Button
            v-if="!bloqueado"
            label="Nuevo ciclo"
            icon="pi pi-plus"
            text
            size="small"
            @click="abrirNuevoCiclo"
          />
        </div>
        <p v-if="cicloSeleccionado" class="text-xs text-surface-600 dark:text-surface-400 mt-2">
          Lo que subas quedará asociado a este ciclo.
        </p>
        <p v-else class="text-xs text-surface-600 dark:text-surface-400 mt-2">
          Sin un ciclo elegido, los archivos se suben sin asociar y no se emparejan entre sub-fases.
        </p>
      </div>

      <Message v-if="errorArchivo" severity="error" class="mb-3" @close="errorArchivo = ''">
        {{ errorArchivo }}
      </Message>

      <Message v-if="bloqueado" severity="info" class="mb-3" :closable="false">
        La fase está aprobada: no se pueden agregar ni eliminar archivos.
      </Message>

      <EsqueletoTabla v-if="evidencias.isPending.value" :filas="3" />

      <ErrorDeCarga v-else-if="evidencias.isError.value" :consulta="evidencias" mensaje="No se pudieron cargar los archivos." />

      <EstadoVacio
        v-else-if="!evidencias.data.value?.length"
        icono="pi pi-folder-open"
        :titulo="
          conCiclo && cicloSeleccionado
            ? 'No hay archivos en este ciclo todavía'
            : 'Todavía no se subió ningún archivo'
        "
        detalle="Buena parte del trabajo de auditoría se hace fuera del sistema: acá queda la constancia."
        compacto
      />

      <DataTable v-else :value="evidencias.data.value" size="small" class="text-sm">
        <Column field="nombreArchivo" header="Archivo">
          <template #body="{ data }">
            <span class="font-medium">{{ data.nombreArchivo }}</span>
            <span class="block text-xs text-surface-600 dark:text-surface-400">{{
              formatearBytes(data.tamanoBytes)
            }}</span>
          </template>
        </Column>
        <!-- Solo donde el ciclo significa algo; en las demás sería una columna de guiones. -->
        <Column v-if="conCiclo" header="Ciclo" class="w-40">
          <template #body="{ data }">
            <span :class="data.cicloId ? '' : 'text-surface-600 dark:text-surface-400'">
              {{ nombreCiclo(data.cicloId) }}
            </span>
          </template>
        </Column>
        <Column header="Subido por">
          <template #body="{ data }">{{ nombreDe(data.subidoPor) }}</template>
        </Column>
        <Column header="Fecha">
          <template #body="{ data }">{{ formatearFechaHora(data.subidoEn) }}</template>
        </Column>
        <Column header="" class="w-24">
          <template #body="{ data }">
            <div class="flex justify-end gap-1">
              <Button
                text
                rounded
                size="small"
                severity="secondary"
                icon="pi pi-download"
                aria-label="Descargar"
                v-tooltip.top="'Descargar'"
                @click="onDescargar(data)"
              />
              <Button
                v-if="!bloqueado"
                text
                rounded
                size="small"
                severity="danger"
                icon="pi pi-trash"
                aria-label="Eliminar"
                v-tooltip.top="'Eliminar'"
                @click="onBorrar(data)"
              />
            </div>
          </template>
        </Column>
      </DataTable>
    </template>
  </Card>

  <Dialog
    v-model:visible="dialogoCiclo"
    modal
    header="Nuevo ciclo de auditoría"
    class="w-[min(28rem,92vw)]"
  >
    <div class="flex flex-col gap-4 pt-1">
      <Message v-if="errorCiclo" severity="error" size="small">{{ errorCiclo }}</Message>

      <div class="flex flex-col gap-1.5">
        <label for="cicloNombre" class="text-sm font-medium">Nombre</label>
        <InputText
          id="cicloNombre"
          v-model="nuevoCiclo.nombre"
          fluid
          placeholder="Compras, Ventas, Nómina…"
          autocomplete="off"
        />
        <p class="text-xs text-surface-600 dark:text-surface-400">
          El catálogo es del proyecto: este ciclo también estará disponible en las demás sub-fases.
        </p>
      </div>

      <div class="flex flex-col gap-1.5">
        <label for="cicloDescripcion" class="text-sm font-medium">Descripción (opcional)</label>
        <Textarea
          id="cicloDescripcion"
          v-model="nuevoCiclo.descripcion"
          rows="2"
          auto-resize
          fluid
        />
      </div>

      <div class="flex justify-end gap-2">
        <Button label="Cancelar" text @click="dialogoCiclo = false" />
        <Button label="Crear ciclo" :loading="crearCiclo.isPending.value" @click="guardarCiclo" />
      </div>
    </div>
  </Dialog>
</template>
