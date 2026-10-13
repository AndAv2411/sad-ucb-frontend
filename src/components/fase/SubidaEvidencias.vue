<script setup lang="ts">
import { computed, ref, toRef } from 'vue'
import Card from 'primevue/card'
import EsqueletoTabla from '@/components/esqueleto/EsqueletoTabla.vue'
import Button from 'primevue/button'
import Message from 'primevue/message'
import { useConfirm } from 'primevue/useconfirm'
import { useEvidencias, useBorrarEvidencia, useSubirEvidencia } from '@/composables/useEvidencias'
import { useMiembros } from '@/composables/useProyectos'
import { useAuthStore } from '@/stores/auth'
import { esAutorDeEvidencia, mensajeBorrarEvidencia, validarArchivoEvidencia } from '@/lib/evidencias'
import { descargarEvidencia, type Evidencia } from '@/api/evidencias'
import { mostrarError } from '@/lib/errores'
import { toastExito } from '@/lib/toast'
import { resumenDeArchivos } from '@/lib/archivos'
import { MIME_EVIDENCIA, type ContextoEvidencia } from '@/types/domain'
import ErrorDeCarga from '@/components/ErrorDeCarga.vue'
import EstadoVacio from '@/components/EstadoVacio.vue'
import DialogoSubirArchivo from '@/components/fase/DialogoSubirArchivo.vue'
import VersionesArchivo from '@/components/fase/VersionesArchivo.vue'
import ArchivoItem from '@/components/archivos/ArchivoItem.vue'
import ZonaSubida from '@/components/archivos/ZonaSubida.vue'

/**
 * Subida genérica de archivos de una sub-fase: el análisis de riesgo (4.3), los estados
 * financieros (4.1), los programas de auditoría (5.3) y los documentos de respaldo de las doce.
 *
 * Elegir el archivo no lo sube todavía: abre `DialogoSubirArchivo`, que deja escribirle una
 * descripción opcional (2026-09-22).
 *
 * Desde el 2026-10-02 (pedido del autor: «mejorar el aspecto de las pantallas de archivos») la lista va en filas con
 * el ícono de cada tipo (`ArchivoItem`) y se sube desde una zona que acepta **arrastrar y soltar** (`ZonaSubida`), que
 * además dice qué se acepta. Lo que se suelta pasa por la misma validación que lo que se elige.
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
  /** Fase revisada o aprobada, o quien mira es el administrador sin ser del equipo: no se puede subir ni borrar. */
  bloqueado?: boolean
  /** Por qué, en palabras (`avisoArchivosBloqueados`); sin texto no se muestra aviso. */
  avisoBloqueo?: string | null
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

const errorArchivo = ref('')
/** El archivo elegido y ya validado, esperando la descripción. `null` = diálogo cerrado. */
const archivoPendiente = ref<File | null>(null)

const accept = MIME_EVIDENCIA.join(',')

/** Lo elegido o lo soltado en la zona de subida: se valida acá, porque lo soltado no pasa por el `accept`. */
function recibirArchivo(archivo: File) {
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
        <span>
          <i class="titulo-icono pi pi-paperclip" aria-hidden="true" />{{ titulo }}
          <span
            v-if="evidencias.data.value?.length"
            class="ml-1 rounded-full bg-surface-100 px-2 align-middle text-sm font-semibold tabular-nums text-surface-700 dark:bg-surface-800 dark:text-surface-200"
          >
            {{ evidencias.data.value.length }}
          </span>
        </span>
        <span
          v-if="evidencias.data.value?.length"
          class="text-xs font-normal texto-secundario"
          data-testid="resumen-archivos"
        >
          {{ resumenDeArchivos(evidencias.data.value) }}
        </span>
      </div>
    </template>

    <template #content>
      <p v-if="descripcion" class="text-sm texto-secundario -mt-2 mb-4">{{ descripcion }}</p>

      <Message v-if="errorArchivo" severity="error" class="mb-3" @close="errorArchivo = ''">
        {{ errorArchivo }}
      </Message>

      <Message v-if="bloqueado && avisoBloqueo" severity="info" class="mb-3" :closable="false" data-testid="aviso-bloqueo">
        {{ avisoBloqueo }}
      </Message>

      <EsqueletoTabla v-if="evidencias.isPending.value" :filas="3" />

      <ErrorDeCarga
        v-else-if="evidencias.isError.value"
        :consulta="evidencias"
        mensaje="No se pudieron cargar los archivos."
      />

      <!-- Sin archivos y con la fase bloqueada no hay dónde subir: el estado vacío lo explica. -->
      <EstadoVacio
        v-else-if="!evidencias.data.value?.length && bloqueado"
        icono="pi pi-folder-open"
        titulo="No se subió ningún archivo"
        compacto
      />

      <ul v-else-if="evidencias.data.value?.length" class="flex flex-col gap-2" data-testid="lista-archivos">
        <ArchivoItem
          v-for="archivo in evidencias.data.value"
          :key="archivo.id"
          :nombre="archivo.nombreArchivo"
          :mime="archivo.tipoMime"
          :descripcion="archivo.descripcion"
          :tamano-bytes="archivo.tamanoBytes"
          :autor="nombreDe(archivo.subidoPor)"
          :fecha="archivo.subidoEn"
        >
          <template #acciones>
            <!-- Versión nueva e historial (2026-09-30): cualquier miembro, aunque el archivo sea de otro. -->
            <VersionesArchivo :evidencia="archivo" :proyecto-id="proyectoId" :bloqueado="bloqueado" />
            <Button
              text
              rounded
              size="small"
              severity="secondary"
              icon="pi pi-download"
              aria-label="Descargar"
              v-tooltip.top="'Descargar'"
              @click="onDescargar(archivo)"
            />
            <Button
              v-if="!bloqueado && esAutorDeEvidencia(archivo, auth.usuario?.id)"
              text
              rounded
              size="small"
              severity="danger"
              icon="pi pi-trash"
              aria-label="Eliminar"
              v-tooltip.top="'Eliminar'"
              @click="onBorrar(archivo)"
            />
          </template>
        </ArchivoItem>
      </ul>

      <!--
        La zona de subida, al pie de la lista o, sin archivos, en su lugar. Dice qué se acepta, que antes iba en una
        línea suelta bajo el título.
      -->
      <ZonaSubida
        v-if="!bloqueado && !evidencias.isPending.value && !evidencias.isError.value"
        :accept="accept"
        :texto="evidencias.data.value?.length ? 'Arrastra otro archivo acá' : 'Arrastra el primer archivo acá'"
        detalle="PDF, imagen, Word o Excel. Hasta 25 MB por archivo."
        :cargando="subir.isPending.value"
        :compacta="!!evidencias.data.value?.length"
        :class="{ 'mt-3': evidencias.data.value?.length }"
        @elegir="recibirArchivo"
      />
    </template>
  </Card>

  <DialogoSubirArchivo
    v-model:archivo="archivoPendiente"
    :subiendo="subir.isPending.value"
    @subir="onSubir"
  />
</template>
