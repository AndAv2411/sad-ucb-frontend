<script setup lang="ts">
import { computed, reactive, ref, watch } from 'vue'
import Card from 'primevue/card'
import Button from 'primevue/button'
import Textarea from 'primevue/textarea'
import InputText from 'primevue/inputtext'
import Message from 'primevue/message'
import AvisoConflicto from '@/components/fase/AvisoConflicto.vue'
import { useEntornoExterno, useGuardarEntornoExterno } from '@/composables/useEntornoExterno'
import { useCambiosSinGuardar } from '@/composables/useCambiosSinGuardar'
import { entornoExternoSchema } from '@/schemas/entornoExterno'
import { esConflictoDeEdicion, mostrarError, sinErroresDeLista } from '@/lib/errores'
import { toastExito } from '@/lib/toast'
import { conClave, conClaves, type ConClave } from '@/lib/listaEditable'
import type { EntornoExterno } from '@/api/entornoExterno'
import ErrorDeCarga from '@/components/ErrorDeCarga.vue'
import EsqueletoFormulario from '@/components/esqueleto/EsqueletoFormulario.vue'
import EstadoVacio from '@/components/EstadoVacio.vue'

/**
 * Sub-fase 1.1 — Entorno externo (Figura 21).
 *
 * La tabla de competidores es **reemplazo completo**: no hay CRUD por fila, el
 * PUT manda siempre la lista entera y el backend borra e inserta de nuevo. Por
 * eso se edita todo en memoria y se guarda de una sola vez.
 */
const props = defineProps<{ faseId: number; bloqueado?: boolean }>()

const query = useEntornoExterno(() => props.faseId)
const guardar = useGuardarEntornoExterno(() => props.faseId)

const form = reactive({
  sectorEconomico: '',
  marcoRegulatorioEspecifico: '',
  factoresEconomicosActuales: '',
  competidores: [] as ConClave<{ razonSocial: string }>[],
})

const errores = ref<Record<string, string>>({})
/** 409 de bloqueo optimista: se resuelve recargando, no reintentando. */
const conflicto = ref(false)

/**
 * Versión sobre la que está editando el usuario. Se captura **al sembrar el
 * formulario**, no al guardar: mandar la versión más fresca en el momento del
 * `PUT` haría que el conflicto nunca se detectara, que es justo lo contrario de
 * lo que se busca.
 */
const versionCargada = ref<string | null>(null)

const { marcarGuardado } = useCambiosSinGuardar(form, () =>
  guardarFormulario({ silencioso: true }),
)

// El GET responde 200 con todo en null cuando la fase está vacía (nunca 404).
watch(
  () => query.data.value,
  (datos) => {
    if (!datos) return
    versionCargada.value = datos.version
    form.sectorEconomico = datos.sectorEconomico ?? ''
    form.marcoRegulatorioEspecifico = datos.marcoRegulatorioEspecifico ?? ''
    form.factoresEconomicosActuales = datos.factoresEconomicosActuales ?? ''
    form.competidores = conClaves(datos.competidores.map((c) => ({ razonSocial: c.razonSocial })))
    marcarGuardado()
  },
  { immediate: true },
)

function agregarCompetidor() {
  form.competidores.push(conClave({ razonSocial: '' }))
}

function quitarCompetidor(indice: number) {
  form.competidores.splice(indice, 1)
  errores.value = sinErroresDeLista(errores.value, 'competidores')
}

const soloLectura = computed(() => props.bloqueado === true)

/**
 * `silencioso`: sin toast de éxito. Lo usa el guardado previo a "Marcar
 * preparada", que avisa una sola vez por los dos pasos.
 */
async function guardarFormulario({ silencioso = false } = {}): Promise<boolean> {
  errores.value = {}
  conflicto.value = false

  const resultado = entornoExternoSchema.safeParse({
    ...form,
    competidores: form.competidores.map((c, i) => ({ razonSocial: c.razonSocial, orden: i + 1 })),
  })

  if (!resultado.success) {
    for (const issue of resultado.error.issues) {
      errores.value[issue.path.join('.')] = issue.message
    }
    return false
  }

  // `orden` se deriva de la posición en la lista: es lo único que el backend
  // usa para reconstruir el mismo orden al releer.
  const body: EntornoExterno = {
    sectorEconomico: resultado.data.sectorEconomico || null,
    marcoRegulatorioEspecifico: resultado.data.marcoRegulatorioEspecifico || null,
    factoresEconomicosActuales: resultado.data.factoresEconomicosActuales || null,
    competidores: resultado.data.competidores,
    version: versionCargada.value,
  }

  try {
    await guardar.mutateAsync(body)
    marcarGuardado()
    if (!silencioso) toastExito('Se guardó el entorno externo.', 'Guardado')
    return true
  } catch (e) {
    if (esConflictoDeEdicion(e)) conflicto.value = true
    else mostrarError(e)
    return false
  }
}

async function recargar() {
  conflicto.value = false
  await query.refetch()
}

const claseLabel = 'text-sm font-medium text-surface-900 dark:text-surface-100'
</script>

<template>
  <Card>
    <template #title>Entorno externo</template>
    <template #content>
      <EsqueletoFormulario v-if="query.isPending.value" :campos="3" con-lista />

      <ErrorDeCarga v-else-if="query.isError.value" :consulta="query" mensaje="No se pudo cargar el contenido de la fase." />

      <!-- El aviso de conflicto va dentro del mismo `v-else`: si quedara suelto,
           rompería la cadena y el formulario se mostraría también mientras carga
           o cuando el GET falló. -->
      <template v-else>
        <!-- Aparece justo después de pulsar Guardar y empuja el formulario hacia
             abajo. El fundido corto evita que el salto se lea como un error de la
             pantalla en vez de como el aviso que es. -->
        <Transition name="aparecer">
          <AvisoConflicto v-if="conflicto" :cargando="query.isFetching.value" @recargar="recargar" />
        </Transition>

        <form class="flex flex-col gap-5 mt-2" @submit.prevent="guardarFormulario()">
          <div class="flex flex-col gap-1.5">
            <label for="sectorEconomico" :class="claseLabel">Sector económico</label>
            <Textarea
              id="sectorEconomico"
              v-model="form.sectorEconomico"
              rows="3"
              fluid
              :disabled="soloLectura"
              placeholder="En qué sector opera la entidad auditada"
            />
            <Message v-if="errores.sectorEconomico" severity="error" size="small" variant="simple">
              {{ errores.sectorEconomico }}
            </Message>
          </div>

          <div class="flex flex-col gap-1.5">
            <label for="marcoRegulatorio" :class="claseLabel">Marco regulatorio específico</label>
            <Textarea
              id="marcoRegulatorio"
              v-model="form.marcoRegulatorioEspecifico"
              rows="3"
              fluid
              :disabled="soloLectura"
              placeholder="Normas, entes reguladores y obligaciones que aplican"
            />
            <Message
              v-if="errores.marcoRegulatorioEspecifico"
              severity="error"
              size="small"
              variant="simple"
            >
              {{ errores.marcoRegulatorioEspecifico }}
            </Message>
          </div>

          <div class="flex flex-col gap-1.5">
            <label for="factoresEconomicos" :class="claseLabel">Factores económicos actuales</label>
            <Textarea
              id="factoresEconomicos"
              v-model="form.factoresEconomicosActuales"
              rows="3"
              fluid
              :disabled="soloLectura"
              placeholder="Inflación, tipo de cambio, situación del sector…"
            />
            <Message
              v-if="errores.factoresEconomicosActuales"
              severity="error"
              size="small"
              variant="simple"
            >
              {{ errores.factoresEconomicosActuales }}
            </Message>
          </div>

          <div class="flex flex-col gap-2">
            <div class="flex items-center justify-between gap-3">
              <span :class="claseLabel">Competidores</span>
              <Button
                v-if="!soloLectura"
                type="button"
                label="Agregar"
                icon="pi pi-plus"
                text
                size="small"
                @click="agregarCompetidor"
              />
            </div>

            <EstadoVacio
              v-if="!form.competidores.length"
              icono="pi pi-building"
              titulo="Sin competidores registrados"
              detalle="Agrega los competidores más relevantes del sector en el que opera la entidad."
              compacto
            />

            <!--
              `<TransitionGroup>` y no un `<div>` pelado: al quitar una fila del
              medio, las de abajo suben deslizándose (FLIP) en vez de saltar. La
              clave es `claveLocal`, no el índice — con el índice, Vue creería
              que la fila que se fue es la última y animaría la equivocada.

              `relative` es necesario porque `.lista-leave-active` saca al
              elemento saliente del flujo con `position: absolute`.
            -->
            <TransitionGroup name="lista" tag="div" class="relative flex flex-col gap-3">
              <div
                v-for="(competidor, i) in form.competidores"
                :key="competidor.claveLocal"
                class="flex flex-col gap-1"
              >
              <div class="flex items-center gap-2">
                <span class="text-sm text-surface-600 dark:text-surface-400 w-6 shrink-0">{{ i + 1 }}.</span>
                <InputText
                  v-model="competidor.razonSocial"
                  fluid
                  :disabled="soloLectura"
                  placeholder="Razón social del competidor"
                  :invalid="!!errores[`competidores.${i}.razonSocial`]"
                  :aria-label="`Competidor ${i + 1}`"
                />
                <Button
                  v-if="!soloLectura"
                  type="button"
                  text
                  rounded
                  severity="danger"
                  icon="pi pi-times"
                  aria-label="Quitar competidor"
                  @click="quitarCompetidor(i)"
                />
              </div>
              <Message
                v-if="errores[`competidores.${i}.razonSocial`]"
                severity="error"
                size="small"
                variant="simple"
                class="ml-8"
              >
                {{ errores[`competidores.${i}.razonSocial`] }}
              </Message>
              </div>
            </TransitionGroup>
          </div>

          <div v-if="!soloLectura" class="flex justify-end">
            <Button
              type="submit"
              label="Guardar"
              icon="pi pi-save"
              :loading="guardar.isPending.value"
            />
          </div>
        </form>
      </template>
    </template>
  </Card>
</template>
