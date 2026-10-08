<script setup lang="ts">
import { computed, reactive, ref, watch } from 'vue'
import Card from 'primevue/card'
import Button from 'primevue/button'
import Dialog from 'primevue/dialog'
import InputText from 'primevue/inputtext'
import Textarea from 'primevue/textarea'
import Message from 'primevue/message'
import { useConfirm } from 'primevue/useconfirm'
import EsqueletoLista from '@/components/esqueleto/EsqueletoLista.vue'
import ErrorDeCarga from '@/components/ErrorDeCarga.vue'
import EstadoVacio from '@/components/EstadoVacio.vue'
import AvisoConflicto from '@/components/fase/AvisoConflicto.vue'
import {
  useActualizarAsuntoClave,
  useAsuntosClave,
  useBorrarAsuntoClave,
  useCrearAsuntoClave,
} from '@/composables/useAsuntosClave'
import { CAMPOS_ASUNTO, completitudAsunto, textoCompletitud, type CampoAsunto } from '@/lib/asuntosClave'
import { esConflictoDeEdicion, mensajeError, mostrarError, normalizarError } from '@/lib/errores'
import { toastExito, toastInfo } from '@/lib/toast'
import { MAX_TEXTO_LARGO, MAX_TITULO_ASUNTO_CLAVE } from '@/schemas/limites'
import type { AsuntoClave } from '@/api/asuntosClave'

/**
 * Asuntos clave de auditoría (sub-fase 5.1, B7 del Dr. Mendoza, backend V53).
 *
 * Varios por proyecto, cada uno con un título y los tres campos que definieron los docentes: lo que hace la empresa,
 * lo que dice la norma y lo que hace el auditor. Solo el título es obligatorio; la ficha dice en palabras qué campos
 * faltan. Cada asunto se dibuja como la ficha de un hallazgo (pedido de auditoría: «parecido a los hallazgos»), con
 * los mismos colores para el mismo papel. Mismo bloqueo optimista que el programa de la 5.3.
 */
const props = defineProps<{ faseId: number; bloqueado?: boolean }>()

const confirm = useConfirm()
const query = useAsuntosClave(() => props.faseId)
const crear = useCrearAsuntoClave(() => props.faseId)
const actualizar = useActualizarAsuntoClave(() => props.faseId)
const borrar = useBorrarAsuntoClave(() => props.faseId)

const soloLectura = computed(() => props.bloqueado === true)
const filas = computed(() => query.data.value ?? [])
const guardando = computed(() => crear.isPending.value || actualizar.isPending.value)

/**
 * Cada asunto con lo que dibuja su ficha, calculado una vez por cambio de la lista y no en cada uso de la plantilla:
 * cuántos campos tiene, en palabras cuáles faltan y los escritos, en el orden de los docentes (los vacíos no se
 * dibujan; la barrita dice cuáles faltan).
 */
const fichas = computed(() =>
  filas.value.map((asunto) => ({
    asunto,
    llenos: completitudAsunto(asunto).llenos,
    texto: textoCompletitud(asunto),
    escritos: CAMPOS_ASUNTO.filter((c) => asunto[c.clave]?.trim()),
  })),
)

const MENSAJE_ELIMINADO = 'Ese asunto clave ya no está: otra persona lo eliminó.'
const noEsta = (e: unknown) => normalizarError(e).status === 404

// --- Diálogo de alta / edición ---------------------------------------------

const abierto = ref(false)
const enEdicion = ref<AsuntoClave | null>(null)
const errores = ref<Record<string, string>>({})
const errorServidor = ref('')
const conflicto = ref(false)

const form = reactive<{ titulo: string } & Record<CampoAsunto, string>>({
  titulo: '',
  practicaEmpresa: '',
  criterioNormativo: '',
  respuestaAuditor: '',
})

watch(abierto, (v) => {
  if (v) sembrar()
})

function sembrar() {
  const a = enEdicion.value
  errores.value = {}
  errorServidor.value = ''
  conflicto.value = false
  form.titulo = a?.titulo ?? ''
  for (const c of CAMPOS_ASUNTO) form[c.clave] = a?.[c.clave] ?? ''
}

function abrirAlta() {
  enEdicion.value = null
  abierto.value = true
}

function abrirEdicion(a: AsuntoClave) {
  enEdicion.value = a
  abierto.value = true
}

async function recargar() {
  const id = enEdicion.value?.id
  await query.refetch()
  const actual = query.data.value?.find((x) => x.id === id)
  if (!actual) {
    abierto.value = false
    toastInfo(MENSAJE_ELIMINADO, 'Asuntos clave')
    return
  }
  enEdicion.value = actual
  sembrar()
}

async function guardar() {
  errores.value = {}
  errorServidor.value = ''
  conflicto.value = false
  const titulo = form.titulo.replace(/\s+/g, ' ').trim()
  if (!titulo) errores.value.titulo = 'Escribe el título del asunto'
  else if (titulo.length > MAX_TITULO_ASUNTO_CLAVE) errores.value.titulo = `Máximo ${MAX_TITULO_ASUNTO_CLAVE} caracteres`
  for (const c of CAMPOS_ASUNTO) {
    if (form[c.clave].trim().length > MAX_TEXTO_LARGO) errores.value[c.clave] = `Máximo ${MAX_TEXTO_LARGO} caracteres`
  }
  if (Object.keys(errores.value).length) return

  const body = {
    titulo,
    practicaEmpresa: form.practicaEmpresa.trim() || null,
    criterioNormativo: form.criterioNormativo.trim() || null,
    respuestaAuditor: form.respuestaAuditor.trim() || null,
  }
  try {
    if (enEdicion.value) {
      await actualizar.mutateAsync({ id: enEdicion.value.id, body: { ...body, version: enEdicion.value.version } })
    } else {
      await crear.mutateAsync(body)
    }
    toastExito(enEdicion.value ? 'Se guardó el asunto clave.' : 'Se agregó el asunto clave.', 'Asuntos clave')
    abierto.value = false
  } catch (e) {
    if (esConflictoDeEdicion(e)) conflicto.value = true
    else if (enEdicion.value && noEsta(e)) {
      // Otra persona lo borró mientras se editaba: la lista lo seguiría mostrando hasta la próxima recarga.
      abierto.value = false
      toastInfo(MENSAJE_ELIMINADO, 'Asuntos clave')
      void query.refetch()
    } else errorServidor.value = mensajeError(e)
  }
}

function confirmarBorrado(a: AsuntoClave) {
  confirm.require({
    header: 'Eliminar asunto clave',
    message: `¿Eliminar «${a.titulo.slice(0, 80)}»? No se puede deshacer.`,
    icon: 'pi pi-exclamation-triangle',
    acceptProps: { label: 'Eliminar', severity: 'danger' },
    rejectProps: { label: 'Cancelar', text: true, severity: 'secondary' },
    accept: async () => {
      try {
        await borrar.mutateAsync(a.id)
        toastExito('Asunto clave eliminado.')
      } catch (e) {
        if (noEsta(e)) {
          toastInfo(MENSAJE_ELIMINADO, 'Asuntos clave')
          void query.refetch()
        } else mostrarError(e)
      }
    },
  })
}

const claseLabel = 'etiqueta-campo'
</script>

<template>
  <Card>
    <template #title>
      <div class="flex flex-wrap items-center justify-between gap-2">
        <span>
          <i class="titulo-icono pi pi-key" aria-hidden="true" />Asuntos clave de auditoría
          <span
            v-if="filas.length"
            class="ml-1 rounded-full bg-surface-100 px-2 align-middle text-sm font-semibold tabular-nums text-surface-700 dark:bg-surface-800 dark:text-surface-200"
            data-testid="cantidad-asuntos"
          >
            {{ filas.length }}
          </span>
        </span>
        <Button
          v-if="!soloLectura"
          label="Agregar asunto clave"
          icon="pi pi-plus"
          size="small"
          data-testid="agregar-asunto"
          @click="abrirAlta"
        />
      </div>
    </template>

    <template #content>
      <p class="text-sm mb-4 texto-secundario">
        Los asuntos que más atención van a pedir en la auditoría: qué hace la empresa, qué dice la norma y cómo responde
        el auditor.
      </p>

      <EsqueletoLista v-if="query.isPending.value" :filas="2" :con-avatar="false" />

      <ErrorDeCarga
        v-else-if="query.isError.value"
        :consulta="query"
        mensaje="No se pudieron cargar los asuntos clave."
      />

      <EstadoVacio
        v-else-if="!filas.length"
        icono="pi pi-key"
        titulo="Todavía no hay asuntos clave"
        :detalle="
          soloLectura
            ? 'Esta sub-fase no tiene asuntos clave registrados.'
            : 'Agrega cada asunto con su título y escribe sus tres campos a medida que lo trabajes.'
        "
      />

      <ul v-else class="flex flex-col gap-4">
        <li
          v-for="({ asunto, llenos, texto, escritos }, i) in fichas"
          :key="asunto.id"
          class="ficha-hallazgo"
          data-testid="asunto"
        >
          <div class="flex items-start gap-3">
            <span class="numero-hallazgo" aria-hidden="true">{{ i + 1 }}</span>
            <div class="min-w-0 flex-1">
              <p class="text-xs font-semibold uppercase tracking-wide texto-secundario">Asunto clave N° {{ i + 1 }}</p>
              <h3 class="mt-0.5 font-bold leading-snug break-words text-surface-900 dark:text-surface-0">
                {{ asunto.titulo }}
              </h3>
            </div>
            <div v-if="!soloLectura" class="flex items-center gap-1 shrink-0 -mt-1 -mr-1.5">
              <Button
                icon="pi pi-pencil"
                text
                rounded
                size="small"
                aria-label="Editar asunto clave"
                v-tooltip.top="'Editar'"
                @click="abrirEdicion(asunto)"
              />
              <Button
                icon="pi pi-trash"
                text
                rounded
                size="small"
                severity="danger"
                aria-label="Eliminar asunto clave"
                v-tooltip.top="'Eliminar'"
                @click="confirmarBorrado(asunto)"
              />
            </div>
          </div>

          <!-- Cuántos de los tres campos tiene: un segmento por campo, en su color, y lo que falta en palabras. -->
          <div class="mt-3 flex flex-wrap items-center gap-x-3 gap-y-1.5">
            <div
              class="flex gap-1"
              role="img"
              :aria-label="`${llenos} de ${CAMPOS_ASUNTO.length} campos escritos`"
            >
              <span
                v-for="campo in CAMPOS_ASUNTO"
                :key="campo.clave"
                class="segmento-hallazgo"
                :class="[campo.clase, { lleno: !!asunto[campo.clave]?.trim() }]"
              />
            </div>
            <span class="text-xs texto-secundario" data-testid="completitud">{{ texto }}</span>
          </div>

          <dl v-if="escritos.length" class="mt-4 grid gap-3 md:grid-cols-2">
            <div
              v-for="campo in escritos"
              :key="campo.clave"
              class="atributo-hallazgo"
              :class="[campo.clase, { 'md:col-span-2': campo.clave === 'respuestaAuditor' }]"
              :data-testid="`campo-${campo.clave}`"
            >
              <dt class="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wide">
                <i :class="campo.icono" aria-hidden="true" />{{ campo.etiqueta }}
              </dt>
              <dd class="mt-1 text-sm whitespace-pre-line break-words text-surface-800 dark:text-surface-100">
                {{ asunto[campo.clave] }}
              </dd>
            </div>
          </dl>
        </li>
      </ul>
    </template>
  </Card>

  <Dialog
    v-model:visible="abierto"
    modal
    :header="enEdicion ? 'Editar asunto clave' : 'Nuevo asunto clave'"
    class="w-[min(40rem,94vw)]"
  >
    <form class="flex flex-col gap-4 pt-1" data-testid="form-asunto" @submit.prevent="guardar">
      <Message v-if="errorServidor" severity="error" size="small">{{ errorServidor }}</Message>
      <AvisoConflicto
        v-if="conflicto"
        mensaje="Otra persona guardó este asunto clave mientras lo editabas y tu cambio no se aplicó. Carga la versión actual y vuelve a aplicarlo."
        etiqueta-boton="Cargar la actual"
        :cargando="query.isFetching.value"
        @recargar="recargar"
      />

      <div class="flex flex-col gap-1.5">
        <label for="asuntoTitulo" :class="claseLabel">Título</label>
        <InputText
          id="asuntoTitulo"
          v-model="form.titulo"
          fluid
          autocomplete="off"
          :maxlength="MAX_TITULO_ASUNTO_CLAVE"
          :invalid="!!errores.titulo"
        />
        <Message v-if="errores.titulo" severity="error" size="small" variant="simple">{{ errores.titulo }}</Message>
        <small v-else class="text-xs texto-secundario">Nombra el asunto en pocas palabras.</small>
      </div>

      <div v-for="campo in CAMPOS_ASUNTO" :key="campo.clave" class="flex flex-col gap-1.5">
        <label :for="`asunto-${campo.clave}`" :class="claseLabel">{{ campo.etiqueta }}</label>
        <Textarea
          :id="`asunto-${campo.clave}`"
          v-model="form[campo.clave]"
          rows="3"
          auto-resize
          fluid
          :maxlength="MAX_TEXTO_LARGO"
          :invalid="!!errores[campo.clave]"
        />
        <Message v-if="errores[campo.clave]" severity="error" size="small" variant="simple">
          {{ errores[campo.clave] }}
        </Message>
        <small v-else class="text-xs texto-secundario">{{ campo.ayuda }}</small>
      </div>

      <div class="flex justify-end gap-2 pt-1">
        <Button type="button" label="Cancelar" text :disabled="guardando" @click="abierto = false" />
        <Button
          type="submit"
          :label="enEdicion ? 'Guardar cambios' : 'Agregar'"
          :loading="guardando"
          data-testid="guardar-asunto"
        />
      </div>
    </form>
  </Dialog>
</template>
