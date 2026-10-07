<script setup lang="ts">
import { computed, nextTick, reactive, ref } from 'vue'
import Button from 'primevue/button'
import DatePicker from 'primevue/datepicker'
import Dialog from 'primevue/dialog'
import Message from 'primevue/message'
import Select from 'primevue/select'
import Textarea from 'primevue/textarea'
import { useConfirm } from 'primevue/useconfirm'
import EstadoVacio from '@/components/EstadoVacio.vue'
import ErrorDeCarga from '@/components/ErrorDeCarga.vue'
import {
  CLAVE_NOTAS,
  useBorrarNota,
  useCrearNota,
  useEditarNota,
  useMarcarNotaLista,
  useNotasDeFase,
} from '@/composables/useNotas'
import { useMiembros } from '@/composables/useProyectos'
import { useHoy } from '@/composables/useHoy'
import { useQueryClient } from '@tanstack/vue-query'
import { useAuthStore } from '@/stores/auth'
import { aFechaIso, deFechaIso, errorFechaFueraDeRango, PISO_FECHAS, techoFechas } from '@/lib/fecha'
import { esConflictoDeEdicion, mensajeError, mostrarError } from '@/lib/errores'
import { deQuienParaQuien, pendientesParaMi, separarNotas, vencimiento } from '@/lib/notas'
import { toastAdvertencia, toastExito } from '@/lib/toast'
import { MAX_TEXTO_LARGO } from '@/schemas/limites'
import { ETIQUETA_ROL_PROYECTO } from '@/types/domain'
import type { Nota } from '@/api/notas'

/**
 * Notas y tareas de una sub-fase (B5 del Dr. Mendoza, backend V49): un botón arriba a la derecha de la sub-fase, con
 * cuántas tienes pendientes, que abre una ventana con las notas que escribiste o recibiste ahí.
 *
 * Una nota es para un miembro del proyecto o para uno mismo, con fecha límite opcional; **solo la ven quien la escribe
 * y quien la recibe**. Quien la escribe la edita o la borra; quien la recibe la marca como lista. No son contenido: se
 * pueden escribir y marcar también con la sub-fase revisada o aprobada (decisión del autor, 2026-10-06).
 */
const props = defineProps<{
  faseId: number
  faseCodigo: string
  proyectoId: number
}>()

const auth = useAuthStore()
const confirm = useConfirm()
const abierta = ref(false)

/** Se piden siempre (son pocas): el número del botón tiene que estar aunque no se abra la ventana. */
const notas = useNotasDeFase(() => props.faseId)
const { data: miembros } = useMiembros(() => props.proyectoId)
const crear = useCrearNota(() => props.faseId)
const editar = useEditarNota()
const borrar = useBorrarNota()
const marcar = useMarcarNotaLista()

const pendientes = computed(() => pendientesParaMi(notas.data.value ?? []))
/** Empieza con lo que dice el botón (WCAG 2.5.3: quien lo maneja por voz dice «Notas para ti»), y en singular con una. */
const nombreAccesible = computed(() =>
  pendientes.value
    ? `Notas para ti: ${pendientes.value === 1 ? '1 pendiente' : `${pendientes.value} pendientes`} en la sub-fase`
    : 'Notas de la sub-fase',
)
const grupos = computed(() => separarNotas(notas.data.value ?? []))
const hoyLocal = useHoy()
const qc = useQueryClient()

/** «Para mí» primero; después el resto del equipo, con su rol. */
const destinatarios = computed(() => {
  const yo = auth.usuario?.id
  const lista = miembros.value ?? []
  return [
    ...lista.filter((m) => m.usuarioId === yo).map((m) => ({ id: m.usuarioId, etiqueta: 'Para mí' })),
    ...lista
      .filter((m) => m.usuarioId !== yo)
      .map((m) => ({ id: m.usuarioId, etiqueta: `${m.nombre} · ${ETIQUETA_ROL_PROYECTO[m.rol]}` })),
  ]
})

// --- Escribir ---------------------------------------------------------------

const form = reactive<{ destinatarioId: number | null; texto: string; fechaLimite: Date | null }>({
  destinatarioId: null,
  texto: '',
  fechaLimite: null,
})
const errorForm = ref('')

function abrir() {
  abierta.value = true
  if (form.destinatarioId == null) form.destinatarioId = auth.usuario?.id ?? null
}

async function agregar() {
  const texto = form.texto.trim()
  if (form.destinatarioId == null) {
    errorForm.value = 'Elige para quién es la nota.'
    return
  }
  if (!texto) {
    errorForm.value = 'Escribe la nota.'
    return
  }
  const fuera = errorFechaFueraDeRango(form.fechaLimite)
  if (fuera) {
    errorForm.value = fuera
    return
  }
  errorForm.value = ''
  try {
    await crear.mutateAsync({ destinatarioId: form.destinatarioId, texto, fechaLimite: aFechaIso(form.fechaLimite) })
    form.texto = ''
    form.fechaLimite = null
    toastExito('Nota guardada.')
  } catch (e) {
    errorForm.value = mensajeError(e)
  }
}

// --- Editar, borrar y marcar -----------------------------------------------

const enEdicion = ref<number | null>(null)
const edicion = reactive<{ texto: string; fechaLimite: Date | null }>({ texto: '', fechaLimite: null })

async function abrirEdicion(n: Nota) {
  enEdicion.value = n.id
  edicion.texto = n.texto
  edicion.fechaLimite = deFechaIso(n.fechaLimite)
  await nextTick()
  document.getElementById(`nota-editar-${n.id}`)?.focus()
}

async function guardarEdicion(n: Nota) {
  const texto = edicion.texto.trim()
  if (!texto) return
  try {
    await editar.mutateAsync({ id: n.id, texto, fechaLimite: aFechaIso(edicion.fechaLimite), version: n.version })
    enEdicion.value = null
  } catch (e) {
    // 409 «Conflicto de edición»: la nota cambió mientras se editaba (la marcaron como lista, o se editó en otra
    // pestaña). Con la versión vieja cada reintento volvía a fallar: se recarga y se cierra la edición.
    if (esConflictoDeEdicion(e)) {
      toastAdvertencia('La nota cambió mientras la editabas: se volvió a cargar. Revisa y vuelve a editarla.', 'Conflicto de edición')
      enEdicion.value = null
      void qc.invalidateQueries({ queryKey: CLAVE_NOTAS })
      return
    }
    mostrarError(e)
  }
}

function confirmarBorrado(n: Nota) {
  confirm.require({
    header: 'Eliminar nota',
    message: n.paraMi ? 'Se elimina tu nota personal.' : `Se elimina la nota para ${n.destinatarioNombre}.`,
    icon: 'pi pi-exclamation-triangle',
    acceptProps: { label: 'Eliminar', severity: 'danger' },
    rejectProps: { label: 'Cancelar', text: true, severity: 'secondary' },
    accept: async () => {
      try {
        await borrar.mutateAsync(n.id)
      } catch (e) {
        mostrarError(e)
      }
    },
  })
}

/** La que se acaba de marcar como lista hace un pequeño rebote (solo por acción del usuario). */
const recienLista = ref<number | null>(null)

async function alternarLista(n: Nota) {
  try {
    await marcar.mutateAsync({ id: n.id, lista: !n.lista })
    recienLista.value = n.lista ? null : n.id
  } catch (e) {
    mostrarError(e)
  }
}
</script>

<template>
  <!--
    Arriba a la derecha de la sub-fase, a la altura del título (pedido del autor, 2026-10-06: que llame más la atención).
    Con pendientes para quien mira, se tiñe de naranja con un halo y el número en rojo.
  -->
  <Button
    icon="pi pi-comments"
    :label="pendientes ? 'Notas para ti' : 'Notas'"
    outlined
    class="boton-notas"
    :class="{ 'con-pendientes': pendientes > 0 }"
    :badge="pendientes ? String(pendientes) : undefined"
    badge-severity="danger"
    :aria-label="nombreAccesible"
    data-testid="abrir-notas"
    @click="abrir"
  />

  <Dialog
    v-model:visible="abierta"
    modal
    :header="`Notas de la sub-fase ${faseCodigo}`"
    class="w-[min(40rem,94vw)]"
    content-class="flex flex-col gap-4"
  >
    <p class="text-sm texto-secundario -mt-1">
      Solo las ven quien escribe la nota y quien la recibe.
    </p>

    <form class="nota-formulario flex flex-col gap-3" data-testid="form-nota" @submit.prevent="agregar">
      <Message v-if="errorForm" severity="error" size="small" :closable="false">{{ errorForm }}</Message>
      <div class="grid gap-3 sm:grid-cols-[1fr_11rem]">
        <div class="flex flex-col gap-1.5">
          <label for="nota-destinatario" class="text-sm font-medium">Para</label>
          <Select
            v-model="form.destinatarioId"
            input-id="nota-destinatario"
            :options="destinatarios"
            option-label="etiqueta"
            option-value="id"
            placeholder="Elige a quién"
            fluid
          />
        </div>
        <div class="flex flex-col gap-1.5">
          <label for="nota-fecha" class="text-sm font-medium">Fecha límite (opcional)</label>
          <DatePicker
            v-model="form.fechaLimite"
            input-id="nota-fecha"
            date-format="dd/mm/yy"
            show-icon
            icon-display="input"
            show-button-bar
            fluid
            :min-date="PISO_FECHAS"
            :max-date="techoFechas()"
          />
        </div>
      </div>
      <div class="flex flex-col gap-1.5">
        <label for="nota-texto" class="text-sm font-medium">Nota</label>
        <Textarea
          id="nota-texto"
          v-model="form.texto"
          rows="2"
          auto-resize
          fluid
          :maxlength="MAX_TEXTO_LARGO"
          @keydown.enter.ctrl.prevent="agregar"
        />
      </div>
      <Button
        type="submit"
        label="Agregar nota"
        icon="pi pi-plus"
        size="small"
        class="self-end"
        :loading="crear.isPending.value"
        data-testid="agregar-nota"
      />
    </form>

    <ErrorDeCarga v-if="notas.isError.value" :consulta="notas" mensaje="No se pudieron cargar las notas." />

    <EstadoVacio
      v-else-if="notas.isSuccess.value && !notas.data.value?.length"
      icono="pi pi-comments"
      titulo="Todavía no hay notas"
      detalle="Escribe una para alguien del equipo, o para ti, como recordatorio."
      compacto
    />

    <template v-else>
      <section
        v-for="grupo in [
          { clave: 'abiertas', titulo: 'Pendientes', lista: grupos.abiertas },
          { clave: 'listas', titulo: 'Listas', lista: grupos.listas },
        ]"
        v-show="grupo.lista.length"
        :key="grupo.clave"
        :aria-labelledby="`notas-${grupo.clave}`"
        class="flex flex-col gap-2"
      >
        <h3 :id="`notas-${grupo.clave}`" class="text-xs font-medium uppercase tracking-wide texto-secundario">
          {{ grupo.titulo }} ({{ grupo.lista.length }})
        </h3>
        <ul class="flex flex-col gap-2">
          <li
            v-for="n in grupo.lista"
            :key="n.id"
            class="nota"
            :class="[
              n.lista ? 'nota-lista' : `nota-${vencimiento(n, hoyLocal)?.estado ?? 'sin-fecha'}`,
              { 'nota-sello': recienLista === n.id },
            ]"
            :data-testid="`nota-${n.id}`"
          >
            <div class="flex flex-wrap items-center justify-between gap-x-3 gap-y-1">
              <span class="text-xs font-semibold nota-quien">
                <i :class="n.paraMi && !n.escritaPorMi ? 'pi pi-inbox' : 'pi pi-send'" class="mr-1 text-[0.7rem]" aria-hidden="true" />
                {{ deQuienParaQuien(n) }}
              </span>
              <span v-if="vencimiento(n, hoyLocal)" class="nota-vence" data-testid="vence">
                <i class="pi pi-calendar mr-1 text-[0.7rem]" aria-hidden="true" />{{ vencimiento(n, hoyLocal)!.texto }}
              </span>
              <span v-else-if="n.lista" class="nota-vence">
                <i class="pi pi-check-circle mr-1 text-[0.7rem]" aria-hidden="true" />Lista
              </span>
            </div>

            <template v-if="enEdicion === n.id">
              <label :for="`nota-editar-${n.id}`" class="sr-only">Texto de la nota</label>
              <Textarea
                :id="`nota-editar-${n.id}`"
                v-model="edicion.texto"
                rows="2"
                auto-resize
                fluid
                :maxlength="MAX_TEXTO_LARGO"
                @keydown.esc.stop.prevent="enEdicion = null"
              />
              <div class="flex flex-wrap items-end gap-2">
                <div class="flex flex-col gap-1">
                  <label :for="`nota-editar-fecha-${n.id}`" class="text-xs font-medium">Fecha límite</label>
                  <DatePicker
                    v-model="edicion.fechaLimite"
                    :input-id="`nota-editar-fecha-${n.id}`"
                    date-format="dd/mm/yy"
                    show-button-bar
                    :min-date="PISO_FECHAS"
                    :max-date="techoFechas()"
                    class="w-40"
                  />
                </div>
                <Button label="Guardar" icon="pi pi-check" size="small" :loading="editar.isPending.value" @click="guardarEdicion(n)" />
                <Button label="Cancelar" size="small" text severity="secondary" @click="enEdicion = null" />
              </div>
            </template>
            <p v-else class="nota-texto">{{ n.texto }}</p>

            <div v-if="enEdicion !== n.id" class="flex flex-wrap items-center justify-end gap-1">
              <Button
                v-if="n.paraMi"
                :label="n.lista ? 'Reabrir' : 'Marcar como lista'"
                :icon="n.lista ? 'pi pi-replay' : 'pi pi-check'"
                size="small"
                :severity="n.lista ? 'secondary' : 'success'"
                :outlined="!n.lista"
                :text="n.lista"
                :loading="marcar.isPending.value && marcar.variables.value?.id === n.id"
                data-testid="marcar-lista"
                @click="alternarLista(n)"
              />
              <Button
                v-if="n.escritaPorMi && !n.lista"
                icon="pi pi-pencil"
                text
                rounded
                size="small"
                severity="secondary"
                aria-label="Editar la nota"
                v-tooltip.top="'Editar'"
                @click="abrirEdicion(n)"
              />
              <Button
                v-if="n.escritaPorMi"
                icon="pi pi-trash"
                text
                rounded
                size="small"
                severity="danger"
                aria-label="Eliminar la nota"
                v-tooltip.top="'Eliminar'"
                @click="confirmarBorrado(n)"
              />
            </div>
          </li>
        </ul>
      </section>
    </template>
  </Dialog>
</template>
