<script setup lang="ts">
import { computed, ref, toRef } from 'vue'
import Card from 'primevue/card'
import EsqueletoTabla from '@/components/esqueleto/EsqueletoTabla.vue'
import Button from 'primevue/button'
import Message from 'primevue/message'
import DataTable from 'primevue/datatable'
import Column from 'primevue/column'
import { useConfirm } from 'primevue/useconfirm'
import { useEvidencias, useBorrarEvidencia, useSubirEvidencia } from '@/composables/useEvidencias'
import { useMiembros } from '@/composables/useProyectos'
import { useAuthStore } from '@/stores/auth'
import { esAutorDeEvidencia, mensajeBorrarEvidencia, validarArchivoEvidencia } from '@/lib/evidencias'
import { descargarEvidencia, type Evidencia } from '@/api/evidencias'
import { mostrarError } from '@/lib/errores'
import { toastExito } from '@/lib/toast'
import { formatearFechaHora } from '@/lib/fecha'
import { formatearBytes } from '@/lib/formato'
import { MIME_EVIDENCIA, type ContextoEvidencia } from '@/types/domain'
import ErrorDeCarga from '@/components/ErrorDeCarga.vue'
import EstadoVacio from '@/components/EstadoVacio.vue'
import DialogoSubirArchivo from '@/components/fase/DialogoSubirArchivo.vue'
import VersionesArchivo from '@/components/fase/VersionesArchivo.vue'

/**
 * Subida genérica de archivos de una sub-fase: el análisis de riesgo (4.3), los estados
 * financieros (4.1), los programas de auditoría (5.3) y los documentos de respaldo de las doce.
 *
 * Elegir el archivo no lo sube todavía: abre `DialogoSubirArchivo`, que deja escribirle una
 * descripción opcional (2026-09-22).
 *
 * **3.1 y 3.2 no pasan por acá**: se organizan por ciclo de negocio y usan `EvidenciasPorCiclo`.
 * Hasta el 2026-09-17 este componente tenía además un selector de ciclo que servía a la vez de
 * filtro y de etiqueta, y era justo lo que confundía.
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
}>()

const confirm = useConfirm()
const auth = useAuthStore()

// Se acota a esta sub-fase: el listado del backend es por proyecto, y sin este
// recorte los documentos de respaldo de una fase se verían en todas las demás.
const evidencias = useEvidencias(
  toRef(props, 'proyectoId'),
  computed<ContextoEvidencia | undefined>(() => props.contexto),
  toRef(props, 'faseId'),
)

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
/** El archivo elegido y ya validado, esperando la descripción. `null` = diálogo cerrado. */
const archivoPendiente = ref<File | null>(null)

const accept = MIME_EVIDENCIA.join(',')

async function onArchivoElegido(evento: Event) {
  const input = evento.target as HTMLInputElement
  const archivo = input.files?.[0]
  input.value = '' // permite volver a elegir el mismo archivo
  if (!archivo) return

  errorArchivo.value = validarArchivoEvidencia(archivo) ?? ''
  if (errorArchivo.value) return

  archivoPendiente.value = archivo
}

async function onSubir(descripcion: string) {
  const archivo = archivoPendiente.value
  if (!archivo) return
  try {
    await subir.mutateAsync({
      archivo,
      faseId: props.faseId,
      contexto: props.contexto,
      // Sin ciclo: donde el ciclo significa algo (3.1 y 3.2) se usa `EvidenciasPorCiclo`.
      cicloId: null,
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

function onBorrar(evidencia: Evidencia) {
  confirm.require({
    header: 'Eliminar archivo',
    message: mensajeBorrarEvidencia(evidencia),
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

      <Message v-if="errorArchivo" severity="error" class="mb-3" @close="errorArchivo = ''">
        {{ errorArchivo }}
      </Message>

      <Message v-if="bloqueado" severity="info" class="mb-3" :closable="false">
        La fase está revisada o aprobada: no se pueden agregar, reemplazar ni eliminar archivos.
      </Message>

      <EsqueletoTabla v-if="evidencias.isPending.value" :filas="3" />

      <ErrorDeCarga
        v-else-if="evidencias.isError.value"
        :consulta="evidencias"
        mensaje="No se pudieron cargar los archivos."
      />

      <EstadoVacio
        v-else-if="!evidencias.data.value?.length"
        icono="pi pi-folder-open"
        titulo="Todavía no se subió ningún archivo"
        detalle="Buena parte del trabajo de auditoría se hace fuera del sistema: acá queda la constancia."
        compacto
      />

      <DataTable v-else :value="evidencias.data.value" size="small" class="text-sm">
        <Column field="nombreArchivo" header="Archivo">
          <template #body="{ data }">
            <span class="font-medium break-all">{{ data.nombreArchivo }}</span>
            <span
              v-if="data.descripcion"
              class="block text-sm text-surface-700 dark:text-surface-200 whitespace-pre-line"
              >{{ data.descripcion }}</span
            >
            <span class="block text-xs text-surface-600 dark:text-surface-400">{{
              formatearBytes(data.tamanoBytes)
            }}</span>
          </template>
        </Column>
        <Column header="Subido por">
          <template #body="{ data }">{{ nombreDe(data.subidoPor) }}</template>
        </Column>
        <Column header="Fecha">
          <template #body="{ data }">{{ formatearFechaHora(data.subidoEn) }}</template>
        </Column>
        <Column header="" class="w-36">
          <template #body="{ data }">
            <div class="flex items-center justify-end gap-1">
              <!-- Versión nueva e historial (2026-09-30): cualquier miembro, aunque el archivo sea de otro. -->
              <VersionesArchivo :evidencia="data" :proyecto-id="proyectoId" :bloqueado="bloqueado" />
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
                v-if="!bloqueado && esAutorDeEvidencia(data, auth.usuario?.id)"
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

  <DialogoSubirArchivo
    v-model:archivo="archivoPendiente"
    :subiendo="subir.isPending.value"
    @subir="onSubir"
  />
</template>
