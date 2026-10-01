<script setup lang="ts">
import { computed, ref, toRef } from 'vue'
import Card from 'primevue/card'
import EsqueletoTabla from '@/components/esqueleto/EsqueletoTabla.vue'
import Button from 'primevue/button'
import Message from 'primevue/message'
import Tag from 'primevue/tag'
import DataTable from 'primevue/datatable'
import Column from 'primevue/column'
import { useConfirm } from 'primevue/useconfirm'
import { useMpa, useSubirMpaFinal } from '@/composables/useMpa'
import { useEvidencias, useBorrarEvidencia } from '@/composables/useEvidencias'
import { useMiembros } from '@/composables/useProyectos'
import { useAuthStore } from '@/stores/auth'
import { esAutorDeEvidencia } from '@/lib/evidencias'
import { descargarBorradorMpa } from '@/api/mpa'
import { descargarEvidencia, type Evidencia } from '@/api/evidencias'
import { mostrarError } from '@/lib/errores'
import { toastExito } from '@/lib/toast'
import { formatearFechaHora } from '@/lib/fecha'
import { formatearBytes } from '@/lib/formato'
import { MAX_EVIDENCIA_BYTES, MIME_EVIDENCIA } from '@/types/domain'
import ErrorDeCarga from '@/components/ErrorDeCarga.vue'
import EstadoVacio from '@/components/EstadoVacio.vue'

/**
 * Sub-fase 5.2 — Memorándum de Planificación de Auditoría (Figura 31).
 *
 * Es la única sub-fase que no se "llena": el borrador lo **arma el backend** con
 * lo cargado en las diez anteriores, el equipo lo edita fuera del sistema y
 * sube el resultado.
 *
 * Dos cosas que la pantalla tiene que dejar claras:
 *
 * - **El MPA se bloquea al marcar la sub-fase como preparada, no al subir**
 *   (decisión del usuario, 2026-09-16). Antes subir bloqueaba en el mismo paso,
 *   y un documento equivocado quedaba como el final. Ahora se suben y borran
 *   versiones libremente; la confirmación va en "Marcar preparada"
 *   (`lib/mpa`), y una observación del revisor lo desbloquea.
 * - Subir de nuevo **no reemplaza**: el backend deja las dos evidencias
 *   `MPA_FINAL` conviviendo. De ahí que la tabla liste las versiones en vez de
 *   mostrar "el" archivo final: si no se ven todas, no hay forma de saber cuál
 *   es la buena.
 */
const props = defineProps<{
  proyectoId: number
  faseId: number
  /**
   * La **fase** está APROBADO (viene de `FaseView`). Es más que
   * `mpa.bloqueado`, que ya vale `true` con la fase solo preparada.
   */
  bloqueado?: boolean
}>()

const confirm = useConfirm()
const auth = useAuthStore()

const mpa = useMpa(() => props.faseId)
const subir = useSubirMpaFinal(() => props.faseId)
const borrar = useBorrarEvidencia()

const versiones = useEvidencias(
  toRef(props, 'proyectoId'),
  () => 'MPA_FINAL' as const,
  toRef(props, 'faseId'),
)

const { data: miembros } = useMiembros(toRef(props, 'proyectoId'))
function nombreDe(usuarioId: number): string {
  return miembros.value?.find((m) => m.usuarioId === usuarioId)?.nombre ?? `Usuario #${usuarioId}`
}

const faseAprobada = computed(() => props.bloqueado === true)
const mpaBloqueado = computed(() => mpa.data.value?.bloqueado === true)
/** Se pueden subir y borrar versiones: ni aprobada ni preparada. */
const editable = computed(() => !faseAprobada.value && !mpaBloqueado.value)

// --- Borrador -------------------------------------------------------------

const descargandoBorrador = ref(false)

async function onDescargarBorrador() {
  descargandoBorrador.value = true
  try {
    await descargarBorradorMpa(props.faseId)
  } catch (e) {
    mostrarError(e)
  } finally {
    descargandoBorrador.value = false
  }
}

// --- Versión final --------------------------------------------------------

const inputArchivo = ref<HTMLInputElement | null>(null)
const errorArchivo = ref('')
const accept = MIME_EVIDENCIA.join(',')

function elegirArchivo() {
  errorArchivo.value = ''
  inputArchivo.value?.click()
}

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

  // Sin confirmación: subir ya no bloquea nada, y un archivo equivocado se
  // borra de la lista. La confirmación está en "Marcar preparada".
  try {
    await subir.mutateAsync(archivo)
    toastExito(`Se subió ${archivo.name}.`, 'Versión final')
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
    header: 'Eliminar versión',
    message: `¿Eliminar "${evidencia.nombreArchivo}"? No se puede deshacer.`,
    icon: 'pi pi-exclamation-triangle',
    acceptProps: { label: 'Eliminar', severity: 'danger' },
    rejectProps: { label: 'Cancelar', text: true, severity: 'secondary' },
    accept: async () => {
      try {
        await borrar.mutateAsync(evidencia.id)
        toastExito('Versión eliminada.')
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
        <span>Memorándum de Planificación</span>
        <Tag
          v-if="mpa.data.value"
          :value="mpaBloqueado ? 'Bloqueado' : 'Sin bloquear'"
          :severity="mpaBloqueado ? 'success' : 'secondary'"
          :icon="mpaBloqueado ? 'pi pi-lock' : 'pi pi-lock-open'"
        />
      </div>
    </template>

    <template #content>
      <EsqueletoTabla v-if="mpa.isPending.value" :filas="2" />

      <ErrorDeCarga v-else-if="mpa.isError.value" :consulta="mpa" />

      <div v-else class="flex flex-col gap-5">
        <!-- Paso 1: el borrador generado -->
        <section class="flex flex-col gap-2">
          <h3 class="text-sm font-semibold text-surface-900 dark:text-surface-0">
            1 · Descargar el borrador
          </h3>
          <p class="text-sm text-surface-600 dark:text-surface-400">
            El sistema arma un <code>.docx</code> con lo que ya esté cargado en las fases
            anteriores: antecedentes, objetivos, equipo, materialidad, riesgos y el programa de
            auditoría de 5.3, con la marca «IA» y la justificación de lo que se aceptó de la
            asistencia de IA. Lo que todavía no
            se llenó aparece como <em>(pendiente)</em>, así que se puede descargar en cualquier
            momento para ver cómo va quedando. Se genera de nuevo en cada descarga.
          </p>
          <div>
            <Button
              label="Descargar borrador (.docx)"
              icon="pi pi-download"
              size="small"
              outlined
              :loading="descargandoBorrador"
              @click="onDescargarBorrador"
            />
          </div>
        </section>

        <!-- Paso 2: la versión final -->
        <section
          class="flex flex-col gap-2 border-t border-surface-200 dark:border-surface-800 pt-5"
        >
          <h3 class="text-sm font-semibold text-surface-900 dark:text-surface-0">
            2 · Subir la versión final
          </h3>
          <p class="text-sm text-surface-600 dark:text-surface-400">
            El documento revisado y firmado, ya editado fuera del sistema. Puedes subir y borrar
            versiones mientras trabajas: el MPA se bloquea recién al marcar la sub-fase como
            preparada.
          </p>

          <Message v-if="faseAprobada" severity="info" :closable="false" size="small">
            La sub-fase está aprobada: no se pueden subir ni borrar archivos.
          </Message>

          <Message v-else-if="mpaBloqueado" severity="info" :closable="false" size="small">
            <template v-if="mpa.data.value?.fechaBloqueo">
              Bloqueado desde el {{ formatearFechaHora(mpa.data.value.fechaBloqueo) }}, cuando la
              sub-fase se marcó como preparada.
            </template>
            <template v-else>Bloqueado: la sub-fase está preparada.</template>
            Para cambiar la versión final, un revisor tiene que observarla.
          </Message>

          <Message
            v-else-if="(versiones.data.value?.length ?? 0) > 1"
            severity="warn"
            :closable="false"
            size="small"
          >
            Hay {{ versiones.data.value?.length }} versiones. Al marcar la sub-fase como preparada
            se entregan todas: borra las que sobren.
          </Message>

          <Message v-if="errorArchivo" severity="error" :closable="false" size="small">
            {{ errorArchivo }}
          </Message>

          <div v-if="editable">
            <input
              ref="inputArchivo"
              type="file"
              class="hidden"
              :accept="accept"
              @change="onArchivoElegido"
            />
            <Button
              :label="versiones.data.value?.length ? 'Subir otra versión' : 'Subir versión final'"
              icon="pi pi-upload"
              size="small"
              :loading="subir.isPending.value"
              @click="elegirArchivo"
            />
          </div>

          <EsqueletoTabla v-if="versiones.isPending.value" :filas="2" :con-cabecera="false" />

          <EstadoVacio
            v-else-if="!versiones.data.value?.length"
            icono="pi pi-file-word"
            titulo="Todavía no se subió ninguna versión final"
            detalle="Descarga el borrador, edítalo fuera del sistema y súbelo aquí."
            compacto
          />

          <DataTable
            v-else
            :value="versiones.data.value"
            data-key="id"
            class="text-sm mt-2"
            size="small"
          >
            <Column field="nombreArchivo" header="Archivo">
              <template #body="{ data }">
                <span class="break-all">{{ data.nombreArchivo }}</span>
              </template>
            </Column>
            <Column header="Tamaño" class="w-28">
              <template #body="{ data }">{{ formatearBytes(data.tamanoBytes) }}</template>
            </Column>
            <Column header="Subido por" class="w-52">
              <template #body="{ data }">
                {{ nombreDe(data.subidoPor) }}
                <span class="block text-xs text-surface-600 dark:text-surface-400">
                  {{ formatearFechaHora(data.subidoEn) }}
                </span>
              </template>
            </Column>
            <Column header="Acciones" class="w-28">
              <template #body="{ data }">
                <div class="flex items-center gap-1">
                  <Button
                    icon="pi pi-download"
                    text
                    rounded
                    size="small"
                    aria-label="Descargar versión"
                    v-tooltip.top="'Descargar'"
                    @click="onDescargar(data)"
                  />
                  <Button
                    v-if="editable && esAutorDeEvidencia(data, auth.usuario?.id)"
                    icon="pi pi-trash"
                    text
                    rounded
                    size="small"
                    severity="danger"
                    aria-label="Eliminar versión"
                    v-tooltip.top="'Eliminar'"
                    @click="onBorrar(data)"
                  />
                </div>
              </template>
            </Column>
          </DataTable>
        </section>
      </div>
    </template>
  </Card>
</template>
