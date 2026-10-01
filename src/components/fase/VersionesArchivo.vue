<script setup lang="ts">
import { computed, ref, toRef } from 'vue'
import Button from 'primevue/button'
import Dialog from 'primevue/dialog'
import Tag from 'primevue/tag'
import EsqueletoLista from '@/components/esqueleto/EsqueletoLista.vue'
import DialogoSubirArchivo from '@/components/fase/DialogoSubirArchivo.vue'
import { useNuevaVersionEvidencia, useVersionesEvidencia } from '@/composables/useEvidencias'
import { useMiembros } from '@/composables/useProyectos'
import { admiteVersiones, validarArchivoEvidencia } from '@/lib/evidencias'
import { descargarEvidencia, type Evidencia } from '@/api/evidencias'
import { mostrarError } from '@/lib/errores'
import { toastExito, toastError } from '@/lib/toast'
import { formatearFechaHora } from '@/lib/fecha'
import { formatearBytes } from '@/lib/formato'
import { MIME_EVIDENCIA } from '@/types/domain'

/**
 * Versiones de un archivo adjunto (pedido de auditoría, 2026-09-30; backend V38).
 *
 * Cualquier miembro del equipo sube una **versión nueva** de un archivo, aunque lo haya subido otro:
 * la nueva reemplaza a la vigente en la lista, y la anterior queda en el **historial**, que se abre
 * desde la etiqueta «vN» y deja descargar cada versión. Quien subió la anterior recibe un aviso, y
 * queda en la bitácora.
 *
 * Borrar sigue siendo de quien subió (lo decide la lista, no este componente) y ahora borra la
 * versión vigente: la anterior vuelve a quedar vigente.
 *
 * Se usa en las dos listas de archivos —`SubidaEvidencias` y `EvidenciasPorCiclo`— junto al botón
 * de descargar, para que funcione igual en todas las sub-fases.
 */
const props = defineProps<{
  evidencia: Evidencia
  proyectoId: number
  /** Fase revisada o aprobada, o sin permiso de escritura: se ve el historial pero no se sube. */
  bloqueado?: boolean
}>()

const nuevaVersion = useNuevaVersionEvidencia()
const dialogoHistorial = ref(false)
const versiones = useVersionesEvidencia(
  () => props.evidencia.id,
  () => dialogoHistorial.value,
)

// `subidoPor` viene como id: el nombre sale de los miembros del proyecto, como en las listas.
const { data: miembros } = useMiembros(toRef(props, 'proyectoId'))
function nombreDe(usuarioId: number): string {
  return miembros.value?.find((m) => m.usuarioId === usuarioId)?.nombre ?? `Usuario #${usuarioId}`
}

const puedeSubir = computed(() => !props.bloqueado && admiteVersiones(props.evidencia.contexto))

const inputArchivo = ref<HTMLInputElement | null>(null)
const archivoPendiente = ref<File | null>(null)
const accept = MIME_EVIDENCIA.join(',')

function onArchivoElegido(evento: Event) {
  const input = evento.target as HTMLInputElement
  const archivo = input.files?.[0]
  input.value = ''
  if (!archivo) return
  const error = validarArchivoEvidencia(archivo)
  if (error) {
    toastError(error, 'No se puede subir')
    return
  }
  archivoPendiente.value = archivo
}

async function onSubir(descripcion: string) {
  const archivo = archivoPendiente.value
  if (!archivo) return
  try {
    const nueva = await nuevaVersion.mutateAsync({ id: props.evidencia.id, archivo, descripcion })
    archivoPendiente.value = null
    toastExito(
      `«${archivo.name}» es ahora la versión ${nueva.version}. La anterior quedó en el historial.`,
      'Versión nueva',
    )
  } catch (e) {
    // El diálogo queda abierto para reintentar; el 409 dice si alguien se adelantó.
    mostrarError(e)
  }
}

async function onDescargar(v: Evidencia) {
  try {
    await descargarEvidencia(v)
  } catch (e) {
    mostrarError(e)
  }
}
</script>

<template>
  <Tag
    v-if="evidencia.version > 1"
    :value="`v${evidencia.version}`"
    severity="secondary"
    class="text-xs cursor-pointer"
    role="button"
    tabindex="0"
    :aria-label="`Ver las ${evidencia.version} versiones de ${evidencia.nombreArchivo}`"
    v-tooltip.top="'Ver versiones'"
    data-testid="version-archivo"
    @click="dialogoHistorial = true"
    @keydown.enter="dialogoHistorial = true"
  />
  <template v-if="puedeSubir">
    <input ref="inputArchivo" type="file" class="hidden" :accept="accept" @change="onArchivoElegido" />
    <Button
      icon="pi pi-file-arrow-up"
      text
      rounded
      size="small"
      severity="secondary"
      :aria-label="`Subir una versión nueva de ${evidencia.nombreArchivo}`"
      v-tooltip.top="'Subir versión nueva'"
      :loading="nuevaVersion.isPending.value"
      data-testid="nueva-version"
      @click="inputArchivo?.click()"
    />
  </template>

  <DialogoSubirArchivo
    v-model:archivo="archivoPendiente"
    :subiendo="nuevaVersion.isPending.value"
    :titulo="`Versión nueva de «${evidencia.nombreArchivo}»`"
    :descripcion-inicial="evidencia.descripcion ?? ''"
    :aviso="`Reemplaza a la versión ${evidencia.version}, que queda en el historial y se puede seguir descargando. Quien la subió recibe un aviso.`"
    @subir="onSubir"
  />

  <Dialog
    v-model:visible="dialogoHistorial"
    modal
    :header="`Versiones de «${evidencia.nombreArchivo}»`"
    class="w-[min(34rem,92vw)]"
  >
    <EsqueletoLista v-if="versiones.isPending.value" :filas="2" :con-avatar="false" />
    <ul v-else class="flex flex-col gap-3" data-testid="historial-versiones">
      <li
        v-for="v in versiones.data.value"
        :key="v.id"
        class="flex items-start justify-between gap-3 border-l-2 pl-3"
        :class="v.reemplazadaEn ? 'border-surface-200 dark:border-surface-700' : 'border-primary'"
      >
        <div class="min-w-0">
          <p class="text-sm">
            <span class="font-medium">Versión {{ v.version }}</span>
            <span v-if="!v.reemplazadaEn" class="text-xs text-primary ml-2">vigente</span>
          </p>
          <p class="text-sm break-all">{{ v.nombreArchivo }}</p>
          <p v-if="v.descripcion" class="text-sm text-surface-700 dark:text-surface-200 whitespace-pre-line">
            {{ v.descripcion }}
          </p>
          <p class="text-xs text-surface-600 dark:text-surface-400">
            {{ nombreDe(v.subidoPor) }} · {{ formatearFechaHora(v.subidoEn) }} · {{ formatearBytes(v.tamanoBytes) }}
          </p>
        </div>
        <Button
          icon="pi pi-download"
          text
          rounded
          size="small"
          :aria-label="`Descargar la versión ${v.version}`"
          v-tooltip.top="'Descargar'"
          @click="onDescargar(v)"
        />
      </li>
    </ul>
  </Dialog>
</template>
