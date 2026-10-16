<script setup lang="ts">
import { computed, ref } from 'vue'
import Button from 'primevue/button'
import Dialog from 'primevue/dialog'
import InputText from 'primevue/inputtext'
import Message from 'primevue/message'
import { useConfirm } from 'primevue/useconfirm'
import ArchivoItem from '@/components/archivos/ArchivoItem.vue'
import ZonaSubida from '@/components/archivos/ZonaSubida.vue'
import EstadoVacio from '@/components/EstadoVacio.vue'
import type { ArchivoHallazgo, Hallazgo } from '@/api/hallazgos'
import { descargarEvidencia } from '@/api/evidencias'
import { useArchivosHallazgo } from '@/composables/useHallazgos'
import { useEvidencias } from '@/composables/useEvidencias'
import { useIndiceFases } from '@/composables/useFases'
import { archivosParaVincular } from '@/lib/hallazgos'
import { validarArchivoEvidencia } from '@/lib/evidencias'
import { mostrarError } from '@/lib/errores'
import { toastExito } from '@/lib/toast'
import { MIME_EVIDENCIA } from '@/types/domain'

/**
 * Los archivos de un hallazgo (V65, pedido P6 de la presentación del 2026-10-13): se sube uno nuevo o se «jala» uno ya
 * subido en cualquier sub-fase del proyecto, que sigue siendo de ella. Cada uno se ve en su versión vigente. Quitar uno
 * subido al hallazgo lo borra; uno vinculado solo se desvincula. En un hallazgo rechazado no se toca nada.
 */
const props = defineProps<{
  proyectoId: number
  hallazgo: Hallazgo
  /** Miembro, y el hallazgo no está rechazado. */
  editable: boolean
}>()

const confirm = useConfirm()
const { subir, vincular, quitar } = useArchivosHallazgo(() => props.proyectoId)
const numero = computed(() => props.hallazgo.id)

function deDonde(a: ArchivoHallazgo) {
  return a.propio ? 'Subido al hallazgo' : `De la ${a.faseCodigo ?? 'sub-fase'}`
}

async function onDescargar(a: ArchivoHallazgo) {
  try {
    await descargarEvidencia({ id: a.evidenciaId, nombreArchivo: a.nombreArchivo })
  } catch (e) {
    mostrarError(e)
  }
}

// --- Subir -------------------------------------------------------------------

const errorArchivo = ref('')
const accept = MIME_EVIDENCIA.join(',')

async function onElegir(archivo: File) {
  errorArchivo.value = validarArchivoEvidencia(archivo) ?? ''
  if (errorArchivo.value) return
  try {
    await subir.mutateAsync({ id: props.hallazgo.id, archivo })
    toastExito(`Se agregó ${archivo.name} al hallazgo.`, 'Hallazgos')
  } catch (e) {
    mostrarError(e)
  }
}

// --- Quitar ------------------------------------------------------------------

function onQuitar(a: ArchivoHallazgo) {
  confirm.require({
    header: 'Quitar archivo del hallazgo',
    message: a.propio
      ? `«${a.nombreArchivo}» se subió a este hallazgo: al quitarlo se borra.`
      : `«${a.nombreArchivo}» deja de estar en este hallazgo, pero sigue en la ${a.faseCodigo ?? 'sub-fase'}.`,
    icon: 'pi pi-exclamation-triangle',
    acceptProps: { label: 'Quitar', severity: 'danger' },
    rejectProps: { label: 'Cancelar', text: true, severity: 'secondary' },
    accept: async () => {
      try {
        await quitar.mutateAsync({ id: props.hallazgo.id, evidenciaId: a.evidenciaId })
      } catch (e) {
        mostrarError(e)
      }
    },
  })
}

// --- Vincular uno de una sub-fase --------------------------------------------

const eligiendo = ref(false)
const filtro = ref('')
const evidencias = useEvidencias(
  () => props.proyectoId,
  () => undefined,
  undefined,
  undefined,
  eligiendo,
)
const indice = useIndiceFases(() => props.proyectoId)
const grupos = computed(() =>
  archivosParaVincular(
    evidencias.data.value ?? [],
    (indice.data.value ?? []).flatMap((g) => g.fases),
    new Set(props.hallazgo.archivos.map((a) => a.evidenciaId)),
    filtro.value,
  ),
)

function abrirSelector() {
  filtro.value = ''
  eligiendo.value = true
}

async function onVincular(evidenciaId: number, nombre: string) {
  try {
    await vincular.mutateAsync({ id: props.hallazgo.id, evidenciaId })
    toastExito(`Se vinculó ${nombre} al hallazgo.`, 'Hallazgos')
  } catch (e) {
    mostrarError(e)
  }
}
</script>

<template>
  <section class="mt-4 flex flex-col gap-2" :aria-labelledby="`archivos-hallazgo-${numero}`">
    <h4
      :id="`archivos-hallazgo-${numero}`"
      class="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wide texto-secundario"
    >
      <i class="pi pi-paperclip" aria-hidden="true" />Archivos
      <span v-if="hallazgo.archivos.length">({{ hallazgo.archivos.length }})</span>
    </h4>

    <ul v-if="hallazgo.archivos.length" class="flex flex-col gap-2" data-testid="archivos-hallazgo">
      <ArchivoItem
        v-for="a in hallazgo.archivos"
        :key="a.evidenciaId"
        :nombre="a.nombreArchivo"
        :mime="a.tipoMime"
        :tamano-bytes="a.tamanoBytes"
        :descripcion="deDonde(a)"
        :fecha="a.subidoEn"
      >
        <template #acciones>
          <Button
            icon="pi pi-download"
            text
            rounded
            size="small"
            :aria-label="`Descargar ${a.nombreArchivo}`"
            v-tooltip.top="'Descargar'"
            @click="onDescargar(a)"
          />
          <Button
            v-if="editable"
            icon="pi pi-times"
            text
            rounded
            size="small"
            severity="danger"
            :aria-label="`Quitar ${a.nombreArchivo} del hallazgo`"
            v-tooltip.top="'Quitar del hallazgo'"
            data-testid="quitar-archivo-hallazgo"
            @click="onQuitar(a)"
          />
        </template>
      </ArchivoItem>
    </ul>
    <p v-else-if="!editable" class="text-sm texto-secundario">Sin archivos.</p>

    <template v-if="editable">
      <Message v-if="errorArchivo" severity="error" size="small" :closable="false">{{ errorArchivo }}</Message>
      <div class="grid gap-2 md:grid-cols-[1fr_auto] md:items-center">
        <ZonaSubida
          :accept="accept"
          texto="Arrastra un archivo acá"
          detalle="PDF, imagen, Word o Excel. Hasta 25 MB."
          :cargando="subir.isPending.value"
          :etiqueta-accesible="`Subir un archivo al hallazgo N° ${numero}`"
          compacta
          @elegir="onElegir"
        />
        <Button
          label="De una sub-fase"
          icon="pi pi-link"
          size="small"
          outlined
          class="self-start md:self-auto"
          :aria-label="`Vincular al hallazgo un archivo ya subido en una sub-fase`"
          data-testid="vincular-archivo-hallazgo"
          @click="abrirSelector"
        />
      </div>
    </template>
  </section>

  <Dialog
    v-model:visible="eligiendo"
    modal
    header="Vincular un archivo del proyecto"
    class="w-[min(40rem,94vw)]"
  >
    <div class="flex flex-col gap-3 pt-1">
      <p class="text-sm texto-secundario">
        El archivo sigue siendo de su sub-fase: si allí se sube una versión nueva, el hallazgo muestra esa.
      </p>
      <div class="flex flex-col gap-1.5">
        <label :for="`buscar-archivo-${numero}`" class="text-sm font-medium">Buscar por nombre</label>
        <InputText :id="`buscar-archivo-${numero}`" v-model="filtro" fluid autofocus />
      </div>
      <p v-if="evidencias.isPending.value || indice.isPending.value" class="text-sm texto-secundario">Cargando…</p>
      <EstadoVacio
        v-else-if="!grupos.length"
        icono="pi pi-folder-open"
        :titulo="filtro ? 'Ningún archivo con ese nombre' : 'No hay archivos para vincular'"
        detalle="Se ofrecen los archivos subidos en las sub-fases que este hallazgo todavía no tiene."
        compacto
      />
      <div v-else class="flex max-h-[55vh] flex-col gap-4 overflow-y-auto pr-1" data-testid="archivos-para-vincular">
        <section v-for="g in grupos" :key="g.fase.id" :aria-labelledby="`grupo-${numero}-${g.fase.id}`">
          <h5 :id="`grupo-${numero}-${g.fase.id}`" class="mb-1.5 text-xs font-bold uppercase tracking-wide texto-secundario">
            {{ g.fase.codigo }} · {{ g.fase.nombre }}
          </h5>
          <ul class="flex flex-col gap-1.5">
            <li
              v-for="e in g.archivos"
              :key="e.id"
              class="flex items-center justify-between gap-2 rounded-lg border border-surface-200 px-3 py-2 dark:border-surface-700"
            >
              <span class="min-w-0 break-all text-sm">{{ e.nombreArchivo }}</span>
              <Button
                label="Vincular"
                icon="pi pi-link"
                size="small"
                text
                :aria-label="`Vincular ${e.nombreArchivo} al hallazgo`"
                :loading="vincular.isPending.value && vincular.variables.value?.evidenciaId === e.id"
                data-testid="vincular-este"
                @click="onVincular(e.id, e.nombreArchivo)"
              />
            </li>
          </ul>
        </section>
      </div>
    </div>
    <template #footer>
      <Button label="Listo" @click="eligiendo = false" />
    </template>
  </Dialog>
</template>
