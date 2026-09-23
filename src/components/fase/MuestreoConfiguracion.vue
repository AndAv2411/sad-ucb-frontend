<script setup lang="ts">
import { computed, reactive, ref, watch } from 'vue'
import Button from 'primevue/button'
import EsqueletoFormulario from '@/components/esqueleto/EsqueletoFormulario.vue'
import InputText from 'primevue/inputtext'
import InputNumber from 'primevue/inputnumber'
import Textarea from 'primevue/textarea'
import Select from 'primevue/select'
import Message from 'primevue/message'
import {
  useConfiguracionMuestreo,
  useGuardarConfiguracionMuestreo,
  useEjecutarMuestreo,
} from '@/composables/useMuestreo'
import { useCambiosSinGuardar } from '@/composables/useCambiosSinGuardar'
import { useMaterialidadGlobalCalculada } from '@/composables/useMaterialidad'
import { configuracionMuestreoSchema } from '@/schemas/muestreo'
import AvisoConflicto from '@/components/fase/AvisoConflicto.vue'
import SugerenciaRiesgoMuestreo from '@/components/fase/SugerenciaRiesgoMuestreo.vue'
import { NIVELES_RIESGO_OPCIONES } from '@/types/domain'
import { esConflictoDeEdicion, mensajeError } from '@/lib/errores'
import { toastExito } from '@/lib/toast'
import { LOCALE_NUMEROS, formatearMonto } from '@/lib/formato'
import { materialidadEjecucionSugerida, motivoFactorConfianza } from '@/lib/muestreo'
import type { ConfiguracionMuestreo } from '@/api/muestreo'
import ErrorDeCarga from '@/components/ErrorDeCarga.vue'

/**
 * Paso B del muestreo (4.2): el cuestionario que define el tamaño de la
 * muestra, y su ejecución.
 *
 * `intervaloMuestreoCalculado` y `tamanoMuestra` **los calcula el backend** al
 * ejecutar; acá solo se muestran. No se reproduce el cálculo en la UI —a
 * diferencia de materialidad— porque acá no hay un redondeo que el auditor
 * tenga que confirmar: se ejecuta y se ve el resultado.
 *
 * `POST /ejecutar` responde **400** con el motivo si la configuración está
 * incompleta, el factor de confianza no es numérico o la población está vacía.
 * Ese mensaje se muestra tal cual: explica qué falta mejor que cualquier texto
 * genérico.
 */
const props = defineProps<{
  faseId: number
  bloqueado?: boolean
  /** Para ofrecer el nivel que sale de la 4.3. Opcional: sin él, esa sugerencia no se muestra. */
  proyectoId?: number
}>()
const emit = defineEmits<{ ejecutado: [] }>()

const query = useConfiguracionMuestreo(() => props.faseId)
const guardar = useGuardarConfiguracionMuestreo(() => props.faseId)
const ejecutar = useEjecutarMuestreo(() => props.faseId)

const soloLectura = computed(() => props.bloqueado === true)
const errorEjecutar = ref('')
/** 409 de bloqueo optimista: se resuelve recargando, no reintentando. */
const conflicto = ref(false)

/**
 * Versión sobre la que se está editando, capturada **al sembrar** (ver
 * `EntornoExternoForm`): mandar la más fresca al guardar haría que el conflicto
 * no saltara nunca.
 */
const versionCargada = ref<string | null>(null)

const form = reactive({
  valorMonetarioPoblacion: null as number | null,
  materialidadEjecucion: null as number | null,
  factorConfianza: '',
  justificacionFactorConfianza: '',
  desviacionesEsperadas: '',
  riesgoIncorreccionMaterial: null as ConfiguracionMuestreo['riesgoIncorreccionMaterial'],
  reduccionRiesgoPruebasControles: '',
  reduccionRiesgoOtrosProcedimientos: '',
})

const { marcarGuardado } = useCambiosSinGuardar(form, () =>
  guardarFormulario({ silencioso: true }),
)

watch(
  () => query.data.value,
  (d) => {
    if (!d) return
    versionCargada.value = d.version
    form.valorMonetarioPoblacion = d.valorMonetarioPoblacion
    form.materialidadEjecucion = d.materialidadEjecucion
    form.factorConfianza = d.factorConfianza ?? ''
    form.justificacionFactorConfianza = d.justificacionFactorConfianza ?? ''
    form.desviacionesEsperadas = d.desviacionesEsperadas ?? ''
    form.riesgoIncorreccionMaterial = d.riesgoIncorreccionMaterial
    form.reduccionRiesgoPruebasControles = d.reduccionRiesgoPruebasControles ?? ''
    form.reduccionRiesgoOtrosProcedimientos = d.reduccionRiesgoOtrosProcedimientos ?? ''
    marcarGuardado()

    /**
     * Precarga (2026-09-21): si todavía no se escribió el valor monetario de la
     * población pero ya se conoce el total (población cargada), se usa como
     * sugerencia inicial. Antes había que escribirlo a mano, y si no, "Ejecutar
     * muestreo" respondía 400 con el motivo — molesto cuando el dato ya estaba
     * en la propia población subida.
     *
     * Va **después** de `marcarGuardado()` a propósito, no antes: así la
     * sugerencia queda registrada como un cambio sin guardar de verdad —no como
     * si ya viniera persistida—, y el mecanismo que ya existe para eso
     * (`useCambiosSinGuardar`) se encarga de guardarla antes de "Marcar
     * preparada" o de avisar si se sale de la sub-fase sin confirmarla. Sin
     * este orden, alguien podría marcar la fase preparada viendo un número en
     * pantalla que nunca llegó a guardarse, y quien revise después vería el
     * campo en blanco.
     *
     * **No se sugiere nada en solo lectura**, y esto se descubrió mirando la
     * pantalla, no los tests: quien revisa una sub-fase ajena o ya aprobada
     * tiene que ver **lo que está guardado**, no una sugerencia que nadie
     * confirmó y que él ni siquiera puede guardar. Precargar ahí es peor que no
     * precargar: presenta como dato del registro algo que no lo es.
     */
    if (!soloLectura.value && form.valorMonetarioPoblacion == null && d.totalMontoPoblacion != null) {
      form.valorMonetarioPoblacion = d.totalMontoPoblacion
    }
  },
  { immediate: true },
)

/**
 * La materialidad de ejecución se sugiere desde la **global calculada de 4.1** (2026-09-22): es la que
 * usan los papeles de la cátedra, y el campo ya decía "Viene de la sub-fase 4.1" sin que fuera cierto.
 * Sigue siendo editable: es una sugerencia, no un enlace.
 *
 * Es un `watch` aparte del que siembra el formulario porque 4.1 llega **por su cuenta y después**: hay
 * que esperar a la configuración y a la materialidad, en cualquier orden. Se aplica **una sola vez** —
 * si el auditor borra el campo a propósito, no reaparece— y solo si el formulario sigue vacío. Como la
 * precarga del valor monetario, va **después** de `marcarGuardado()`, así que cuenta como un cambio sin
 * guardar de verdad y `useCambiosSinGuardar` se encarga de guardarla o de avisar.
 *
 * Sin `proyectoId` (o en solo lectura) no se sugiere nada: quien revisa tiene que ver lo guardado.
 */
const materialidadGlobal = useMaterialidadGlobalCalculada(() => props.proyectoId)
const sugerenciaMaterialidadAplicada = ref(false)

watch(
  [() => query.data.value, materialidadGlobal],
  ([d, global]) => {
    if (sugerenciaMaterialidadAplicada.value || !d || soloLectura.value) return
    const sugerida = materialidadEjecucionSugerida(d.materialidadEjecucion, global)
    if (sugerida == null) return
    sugerenciaMaterialidadAplicada.value = true
    if (form.materialidadEjecucion == null) form.materialidadEjecucion = sugerida
  },
  { immediate: true },
)

/** Mientras el campo siga con la sugerencia sin guardar; en cuanto se edita o se guarda, deja de decirlo. */
const materialidadPrecargada = computed(() => {
  const sugerida = materialidadEjecucionSugerida(
    query.data.value?.materialidadEjecucion,
    materialidadGlobal.value,
  )
  return sugerida != null && form.materialidadEjecucion === sugerida
})

/**
 * Sigue en `true` mientras la sugerencia no se haya guardado: se apoya en el
 * dato del servidor (no en `form`) para no depender de si el usuario la editó.
 */
const valorPrecargado = computed(
  () => query.data.value?.valorMonetarioPoblacion == null && query.data.value?.totalMontoPoblacion != null,
)

const hayPoblacion = computed(() => (query.data.value?.totalRegistrosPoblacion ?? 0) > 0)
const yaEjecutado = computed(() => query.data.value?.tamanoMuestra != null)

/** Errores por campo del esquema. Vacío = el formulario está bien. */
const errores = ref<Record<string, string>>({})

/** Se avisa mientras se escribe: si no, el porcentaje en vez del factor recién saltaba al ejecutar. */
const motivoFactor = computed(() => motivoFactorConfianza(form.factorConfianza))

/**
 * Valida y devuelve `false` si algo está mal, dejando los mensajes por campo.
 *
 * Se corre antes de guardar **y** antes de ejecutar: ejecutar guarda primero,
 * así que sin esto el segundo camino se saltearía la validación entera.
 */
function validar(): boolean {
  errores.value = {}
  const r = configuracionMuestreoSchema.safeParse({ ...form })
  if (r.success) return true
  for (const issue of r.error.issues) errores.value[String(issue.path[0])] = issue.message
  return false
}

function cuerpo(): ConfiguracionMuestreo {
  return {
    valorMonetarioPoblacion: form.valorMonetarioPoblacion,
    materialidadEjecucion: form.materialidadEjecucion,
    factorConfianza: form.factorConfianza.trim() || null,
    justificacionFactorConfianza: form.justificacionFactorConfianza.trim() || null,
    desviacionesEsperadas: form.desviacionesEsperadas.trim() || null,
    riesgoIncorreccionMaterial: form.riesgoIncorreccionMaterial,
    reduccionRiesgoPruebasControles: form.reduccionRiesgoPruebasControles.trim() || null,
    reduccionRiesgoOtrosProcedimientos: form.reduccionRiesgoOtrosProcedimientos.trim() || null,
    version: versionCargada.value,
  }
}

/** Guarda y deja `versionCargada` al día; el llamador maneja el error. */
async function persistir() {
  const guardada = await guardar.mutateAsync(cuerpo())
  versionCargada.value = guardada.version
  marcarGuardado()
}

/** Un 409 de versión se muestra como aviso de conflicto; el resto, como error. */
function mostrarFallo(e: unknown) {
  if (esConflictoDeEdicion(e)) conflicto.value = true
  else errorEjecutar.value = mensajeError(e)
}

/** `silencioso`: sin toast de éxito (guardado previo a "Marcar preparada"). */
async function guardarFormulario({ silencioso = false } = {}): Promise<boolean> {
  errorEjecutar.value = ''
  conflicto.value = false
  if (!validar()) return false
  try {
    await persistir()
    if (!silencioso) toastExito('Se guardó la configuración.', 'Muestreo')
    return true
  } catch (e) {
    mostrarFallo(e)
    return false
  }
}

async function recargar() {
  conflicto.value = false
  await query.refetch()
}

/**
 * Guarda antes de ejecutar: si no, se calcularía sobre lo último persistido y
 * no sobre lo que el usuario tiene en pantalla — con la muestra saliendo de
 * datos que no son los que ve.
 */
async function onEjecutar() {
  errorEjecutar.value = ''
  conflicto.value = false
  if (!validar()) return
  try {
    await persistir()
    const elementos = await ejecutar.mutateAsync()
    toastExito(`Se seleccionaron ${elementos.length} elementos.`, 'Muestreo ejecutado')
    emit('ejecutado')
  } catch (e) {
    mostrarFallo(e)
  }
}

const claseLabel = 'text-sm font-medium text-surface-900 dark:text-surface-100'
</script>

<template>
  <div class="flex flex-col gap-5">
    <EsqueletoFormulario v-if="query.isPending.value" :campos="4" />

    <ErrorDeCarga v-else-if="query.isError.value" :consulta="query" mensaje="No se pudo cargar la configuración." />

    <template v-else>
      <Message v-if="!hayPoblacion" severity="warn" :closable="false">
        Primero hay que cargar la población: sin ella no se puede calcular la muestra.
      </Message>

      <Transition name="aparecer">
        <AvisoConflicto v-if="conflicto" :cargando="query.isFetching.value" @recargar="recargar" />
      </Transition>

      <form class="flex flex-col gap-4" @submit.prevent="guardarFormulario()">
        <div class="grid gap-4 sm:grid-cols-2">
          <div class="flex flex-col gap-1.5">
            <label for="valorMonetario" :class="claseLabel">Valor monetario de la población</label>
            <InputNumber
              :locale="LOCALE_NUMEROS"
              input-id="valorMonetario"
              v-model="form.valorMonetarioPoblacion"
              :max-fraction-digits="2"
              fluid
              :disabled="soloLectura"
            />
            <Message
              v-if="errores.valorMonetarioPoblacion"
              severity="error"
              size="small"
              variant="simple"
            >
              {{ errores.valorMonetarioPoblacion }}
            </Message>
            <p
              v-else-if="valorPrecargado && !soloLectura"
              class="text-xs text-surface-600 dark:text-surface-400"
            >
              Sugerido a partir del total de la población cargada — puedes ajustarlo.
            </p>
          </div>

          <div class="flex flex-col gap-1.5">
            <label for="materialidadEjecucion" :class="claseLabel">Materialidad de ejecución</label>
            <InputNumber
              :locale="LOCALE_NUMEROS"
              input-id="materialidadEjecucion"
              v-model="form.materialidadEjecucion"
              :max-fraction-digits="2"
              fluid
              :disabled="soloLectura"
            />
            <Message
              v-if="errores.materialidadEjecucion"
              severity="error"
              size="small"
              variant="simple"
            >
              {{ errores.materialidadEjecucion }}
            </Message>
            <p
              v-if="materialidadPrecargada && !soloLectura"
              class="text-xs text-surface-600 dark:text-surface-400"
            >
              Sugerida: la materialidad global calculada en 4.1
              ({{ formatearMonto(materialidadGlobal) }}) — puedes ajustarla.
            </p>
            <p v-else class="text-xs text-surface-600 dark:text-surface-400">
              El error tolerable. Se sugiere la materialidad global calculada en 4.1.
            </p>
          </div>

          <div class="flex flex-col gap-1.5">
            <label for="factorConfianza" :class="claseLabel">Factor de confianza</label>
            <InputText
              id="factorConfianza"
              v-model="form.factorConfianza"
              fluid
              :disabled="soloLectura"
              :invalid="!!(errores.factorConfianza || motivoFactor)"
            />
            <Message
              v-if="errores.factorConfianza || motivoFactor"
              severity="error"
              size="small"
              variant="simple"
            >
              {{ errores.factorConfianza || motivoFactor }}
            </Message>
            <!-- El factor, no el porcentaje: la confusión que motivó la ayuda (2026-09-22). -->
            <p class="text-xs text-surface-600 dark:text-surface-400">
              Es el factor de confiabilidad, no el porcentaje: 3 para un 95 % de confianza, 2,31 para
              90 %, 4,61 para 99 %. Puedes anotar el porcentaje detrás, por ejemplo «3 (95 %)».
            </p>
          </div>

          <div class="flex flex-col gap-1.5">
            <label for="riesgoIncorreccion" :class="claseLabel">
              Riesgo de incorrección material
            </label>
            <Select
              input-id="riesgoIncorreccion"
              v-model="form.riesgoIncorreccionMaterial"
              :options="NIVELES_RIESGO_OPCIONES"
              option-label="etiqueta"
              option-value="valor"
              placeholder="Sin definir"
              show-clear
              fluid
              :disabled="soloLectura"
            />
            <!-- Solo cuando la pantalla sabe de qué proyecto es: el formulario se monta suelto en
                 sus tests, y sin el proyecto no hay forma de llegar a la 4.3. -->
            <SugerenciaRiesgoMuestreo
              v-if="proyectoId"
              :proyecto-id="proyectoId"
              :valor-actual="form.riesgoIncorreccionMaterial"
              :bloqueado="soloLectura"
              @aplicar="form.riesgoIncorreccionMaterial = $event"
            />
          </div>

          <div class="flex flex-col gap-1.5">
            <label for="desviaciones" :class="claseLabel">Desviaciones esperadas</label>
            <InputText
              id="desviaciones"
              v-model="form.desviacionesEsperadas"
              fluid
              :disabled="soloLectura"
            />
            <Message
              v-if="errores.desviacionesEsperadas"
              severity="error"
              size="small"
              variant="simple"
            >
              {{ errores.desviacionesEsperadas }}
            </Message>
          </div>

          <div class="flex flex-col gap-1.5">
            <label for="reduccionControles" :class="claseLabel">
              Reducción del riesgo por pruebas de controles
            </label>
            <InputText
              id="reduccionControles"
              v-model="form.reduccionRiesgoPruebasControles"
              fluid
              :disabled="soloLectura"
            />
            <Message
              v-if="errores.reduccionRiesgoPruebasControles"
              severity="error"
              size="small"
              variant="simple"
            >
              {{ errores.reduccionRiesgoPruebasControles }}
            </Message>
          </div>

          <div class="flex flex-col gap-1.5">
            <label for="reduccionOtros" :class="claseLabel">
              Reducción del riesgo por otros procedimientos
            </label>
            <InputText
              id="reduccionOtros"
              v-model="form.reduccionRiesgoOtrosProcedimientos"
              fluid
              :disabled="soloLectura"
            />
            <Message
              v-if="errores.reduccionRiesgoOtrosProcedimientos"
              severity="error"
              size="small"
              variant="simple"
            >
              {{ errores.reduccionRiesgoOtrosProcedimientos }}
            </Message>
          </div>
        </div>

        <div class="flex flex-col gap-1.5">
          <label for="justificacion" :class="claseLabel">
            Justificación del factor de confianza
          </label>
          <Textarea
            id="justificacion"
            v-model="form.justificacionFactorConfianza"
            rows="2"
            auto-resize
            fluid
            :disabled="soloLectura"
          />
          <Message
            v-if="errores.justificacionFactorConfianza"
            severity="error"
            size="small"
            variant="simple"
          >
            {{ errores.justificacionFactorConfianza }}
          </Message>
        </div>

        <!-- Lo que devuelve el servidor tras ejecutar; vacío hasta entonces. -->
        <div
          v-if="yaEjecutado"
          class="rounded-lg bg-surface-100 dark:bg-surface-800 p-3 flex flex-wrap gap-x-6 gap-y-1 text-sm"
        >
          <span>
            <span class="text-surface-600 dark:text-surface-400">Intervalo de muestreo:</span>
            <strong class="tabular-nums">
              {{ formatearMonto(query.data.value?.intervaloMuestreoCalculado ?? 0) }}</strong
            >
          </span>
          <span>
            <span class="text-surface-600 dark:text-surface-400">Tamaño de la muestra:</span>
            <strong class="tabular-nums"> {{ query.data.value?.tamanoMuestra }}</strong>
          </span>
        </div>

        <Message v-if="errorEjecutar" severity="error" size="small" @close="errorEjecutar = ''">
          {{ errorEjecutar }}
        </Message>

        <div v-if="!soloLectura" class="flex flex-wrap justify-end gap-2">
          <Button
            type="submit"
            label="Guardar"
            icon="pi pi-save"
            outlined
            :loading="guardar.isPending.value"
          />
          <Button
            type="button"
            :label="yaEjecutado ? 'Volver a ejecutar' : 'Ejecutar muestreo'"
            icon="pi pi-play"
            :disabled="!hayPoblacion"
            :loading="ejecutar.isPending.value"
            v-tooltip.top="
              yaEjecutado ? 'Recalcula la muestra y reemplaza la anterior' : 'Calcula la muestra'
            "
            @click="onEjecutar"
          />
        </div>
      </form>
    </template>
  </div>
</template>
