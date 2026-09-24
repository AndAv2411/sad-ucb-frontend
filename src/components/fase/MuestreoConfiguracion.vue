<script setup lang="ts">
import { computed, reactive, ref, watch } from 'vue'
import Button from 'primevue/button'
import Checkbox from 'primevue/checkbox'
import EsqueletoFormulario from '@/components/esqueleto/EsqueletoFormulario.vue'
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
import {
  LOCALE_NUMEROS,
  bloquearSignoMenos,
  formatearFactor,
  formatearFraccionComoPorcentaje,
  formatearMonto,
} from '@/lib/formato'
import { materialidadEjecucionSugerida } from '@/lib/muestreo'
import type { ConfiguracionMuestreo } from '@/api/muestreo'
import ErrorDeCarga from '@/components/ErrorDeCarga.vue'

/**
 * Paso B del muestreo (4.2): el cuestionario que define el tamaño de la muestra, y su ejecución.
 *
 * **Cuatro decisiones del auditor** (materialidad de ejecución, incorrección esperada, riesgo de incorrección
 * material, si hay otros procedimientos sustantivos) más la justificación. **Todo lo demás lo calcula el
 * backend** y esta pantalla lo muestra paso a paso (`calculo`): el riesgo de aceptación incorrecta, el factor de
 * confiabilidad, el intervalo y el tamaño. Desde el 2026-09-22 el factor ya no se teclea —antes había que saber que
 * "3" era un 95 % de confianza— y no se reproduce el cálculo acá: hay una sola fuente, el servidor.
 *
 * `POST /ejecutar` responde **400** con el motivo si falta la materialidad o el riesgo, o si la población está
 * vacía. Ese mensaje se muestra tal cual, pero antes se avisa en el campo que falta.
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
  materialidadEjecucion: null as number | null,
  incorreccionEsperada: null as number | null,
  riesgoIncorreccionMaterial: null as ConfiguracionMuestreo['riesgoIncorreccionMaterial'],
  otrosProcedimientosSustantivos: false,
  justificacion: '',
})

const { hayCambios, marcarGuardado } = useCambiosSinGuardar(form, () =>
  guardarFormulario({ silencioso: true }),
)

watch(
  () => query.data.value,
  (d) => {
    if (!d) return
    versionCargada.value = d.version
    form.materialidadEjecucion = d.materialidadEjecucion
    form.incorreccionEsperada = d.incorreccionEsperada
    form.riesgoIncorreccionMaterial = d.riesgoIncorreccionMaterial
    form.otrosProcedimientosSustantivos = d.otrosProcedimientosSustantivos
    form.justificacion = d.justificacion ?? ''
    marcarGuardado()
  },
  { immediate: true },
)

/**
 * La materialidad de ejecución se sugiere desde la **global calculada de 4.1** (2026-09-22): es la que
 * usan los papeles de la cátedra. Sigue siendo editable: es una sugerencia, no un enlace.
 *
 * Es un `watch` aparte del que siembra el formulario porque 4.1 llega **por su cuenta y después**: hay
 * que esperar a la configuración y a la materialidad, en cualquier orden. Se aplica **una sola vez** —
 * si el auditor borra el campo a propósito, no reaparece— y solo si el formulario sigue vacío. Va
 * **después** de `marcarGuardado()`, así que cuenta como un cambio sin guardar de verdad y
 * `useCambiosSinGuardar` se encarga de guardarla antes de "Marcar preparada" o de avisar al salir; sin ese
 * orden, alguien podría marcar la fase preparada viendo un número que nunca llegó a guardarse.
 *
 * Sin `proyectoId` (o en solo lectura) no se sugiere nada: quien revisa tiene que ver lo guardado, no una
 * sugerencia que nadie confirmó y que ni siquiera puede guardar.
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

const hayPoblacion = computed(() => (query.data.value?.totalRegistrosPoblacion ?? 0) > 0)
const calculo = computed(() => query.data.value?.calculo ?? null)
const ejecucion = computed(() => query.data.value?.ejecucion ?? null)
const yaEjecutado = computed(() => ejecucion.value != null)

/**
 * La confianza que se busca: lo que el riesgo de aceptación incorrecta deja de riesgo. Es el "95 %" de siempre,
 * pero **derivado** —con un riesgo moderado y sin otros procedimientos sale 91,67 %, no 95 %—, y por eso se muestra
 * calculado en vez de dejar que alguien lo teclee.
 */
const confianza = computed(() =>
  calculo.value == null ? null : 1 - calculo.value.riesgoAceptacionIncorrecta,
)

/** Errores por campo del esquema. Vacío = el formulario está bien. */
const errores = ref<Record<string, string>>({})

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

/**
 * Guardar admite el cuestionario a medias, pero correr la muestra no: sin materialidad ni riesgo no hay cálculo.
 * Se avisa en el campo que falta en vez de esperar el 400 del servidor.
 */
function validarParaEjecutar(): boolean {
  if (!validar()) return false
  if (form.materialidadEjecucion == null) {
    errores.value.materialidadEjecucion = 'Indica la materialidad de ejecución para calcular la muestra.'
  }
  if (form.riesgoIncorreccionMaterial == null) {
    errores.value.riesgoIncorreccionMaterial =
      'Elige el riesgo de incorrección material para calcular la muestra.'
  }
  return Object.keys(errores.value).length === 0
}

function cuerpo(): ConfiguracionMuestreo {
  return {
    materialidadEjecucion: form.materialidadEjecucion,
    incorreccionEsperada: form.incorreccionEsperada,
    riesgoIncorreccionMaterial: form.riesgoIncorreccionMaterial,
    otrosProcedimientosSustantivos: form.otrosProcedimientosSustantivos,
    justificacion: form.justificacion.trim() || null,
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
  if (!validarParaEjecutar()) return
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

      <!-- La población que se importó: de solo lectura, sale del Excel y de las partidas específicas. -->
      <div
        v-if="hayPoblacion"
        class="rounded-lg bg-surface-100 dark:bg-surface-800 p-3 flex flex-col gap-1 text-sm"
        data-testid="resumen-poblacion"
      >
        <span>
          <span class="text-surface-600 dark:text-surface-400">Población:</span>
          <strong class="ml-1">{{ query.data.value?.poblacionNombre }}</strong>
          ({{ query.data.value?.totalRegistrosPoblacion }} registros · total
          <span class="tabular-nums">{{ formatearMonto(query.data.value?.totalMontoPoblacion) }}</span
          >)
        </span>
        <span>
          <span class="text-surface-600 dark:text-surface-400"
            >Partidas específicas (se examinan al 100 %):</span
          >
          <strong class="tabular-nums ml-1">{{ formatearMonto(query.data.value?.valorPartidasEspecificas) }}</strong
          >
        </span>
        <span>
          <span class="text-surface-600 dark:text-surface-400">Población sujeta a muestreo:</span>
          <strong class="tabular-nums ml-1">{{ formatearMonto(query.data.value?.valorPoblacionSujetaAMuestreo) }}</strong
          >
          <span class="text-surface-600 dark:text-surface-400">
            — sobre este valor se calcula la muestra.</span
          >
        </span>
      </div>

      <form class="flex flex-col gap-4" @submit.prevent="guardarFormulario()">
        <div class="grid gap-4 sm:grid-cols-2">
          <div class="flex flex-col gap-1.5">
            <label for="materialidadEjecucion" :class="claseLabel">Materialidad de ejecución</label>
            <InputNumber
              :locale="LOCALE_NUMEROS"
              input-id="materialidadEjecucion"
              v-model="form.materialidadEjecucion"
              :max-fraction-digits="2"
              fluid
              :disabled="soloLectura"
              @keydown="bloquearSignoMenos"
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
            <label for="incorreccionEsperada" :class="claseLabel">Incorrección esperada</label>
            <InputNumber
              :locale="LOCALE_NUMEROS"
              input-id="incorreccionEsperada"
              v-model="form.incorreccionEsperada"
              :max-fraction-digits="2"
              fluid
              :disabled="soloLectura"
              @keydown="bloquearSignoMenos"
            />
            <Message
              v-if="errores.incorreccionEsperada"
              severity="error"
              size="small"
              variant="simple"
            >
              {{ errores.incorreccionEsperada }}
            </Message>
            <p v-else class="text-xs text-surface-600 dark:text-surface-400">
              El monto que esperas encontrar mal en la población. Déjalo vacío si esperas cero errores.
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
              :invalid="!!errores.riesgoIncorreccionMaterial"
            />
            <Message
              v-if="errores.riesgoIncorreccionMaterial"
              severity="error"
              size="small"
              variant="simple"
            >
              {{ errores.riesgoIncorreccionMaterial }}
            </Message>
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
            <span :class="claseLabel">Otros procedimientos sustantivos</span>
            <div class="flex items-start gap-2">
              <Checkbox
                v-model="form.otrosProcedimientosSustantivos"
                input-id="otrosProcedimientos"
                binary
                :disabled="soloLectura"
              />
              <label for="otrosProcedimientos" class="text-sm">
                Hay una revisión analítica u otra prueba sustantiva sobre la misma afirmación
                <span class="block text-xs text-surface-600 dark:text-surface-400">
                  Si la hay, el muestreo no carga solo con la evidencia y la muestra puede ser menor.
                </span>
              </label>
            </div>
          </div>
        </div>

        <div class="flex flex-col gap-1.5">
          <label for="justificacion" :class="claseLabel">Justificación</label>
          <Textarea
            id="justificacion"
            v-model="form.justificacion"
            rows="2"
            auto-resize
            fluid
            :disabled="soloLectura"
          />
          <Message v-if="errores.justificacion" severity="error" size="small" variant="simple">
            {{ errores.justificacion }}
          </Message>
          <p v-else class="text-xs text-surface-600 dark:text-surface-400">
            El juicio profesional detrás de estas decisiones, para el papel de trabajo.
          </p>
        </div>

        <!-- Cómo sale el tamaño: cada eslabón, en porcentaje. Lo que antes había que saber de memoria. -->
        <div
          v-if="calculo"
          class="rounded-lg border border-surface-200 dark:border-surface-700 p-3 flex flex-col gap-2 text-sm"
          data-testid="calculo"
        >
          <p class="font-medium text-surface-900 dark:text-surface-100">Cómo se calcula la muestra</p>
          <p v-if="hayCambios" class="text-xs text-amber-700 dark:text-amber-400">
            Cambiaste el cuestionario: guarda para actualizar este cálculo.
          </p>
          <ol class="flex flex-col gap-1.5 list-decimal pl-5">
            <li data-testid="paso-riesgo">
              <strong
                >Riesgo de aceptación incorrecta:
                {{ formatearFraccionComoPorcentaje(calculo.riesgoAceptacionIncorrecta) }}</strong
              >
              — la probabilidad que aceptas de dar por bueno un saldo con error material. Sale de 5 % ÷
              (riesgo de incorrección material × otros procedimientos): riesgo alto 100 %, moderado 60 %, bajo
              30 %; y 100 % si no hay otros procedimientos, 50 % si los hay. Es decir, buscas una
              <strong>confianza del {{ formatearFraccionComoPorcentaje(confianza) }}</strong>.
            </li>
            <li data-testid="paso-factor">
              <strong>Factor de confiabilidad: {{ formatearFactor(calculo.factorConfiabilidad) }}</strong>
              — es esa confianza expresada como número (tabla de Poisson: a menor riesgo, mayor factor). No
              se escribe: lo calcula el sistema.
            </li>
            <li v-if="calculo.factorExpansion != null" data-testid="paso-expansion">
              <strong
                >Incorrección esperada ajustada:
                {{ formatearMonto(calculo.incorreccionEsperadaAjustada) }}</strong
              >
              — la incorrección esperada por el factor de expansión
              {{ formatearFactor(calculo.factorExpansion) }}, que cubre el riesgo de que el error real supere
              al esperado.
            </li>
            <li data-testid="paso-intervalo">
              <strong>Intervalo de muestreo: {{ formatearMonto(calculo.intervalo) }}</strong>
              —
              {{
                calculo.factorExpansion != null
                  ? '(materialidad de ejecución − incorrección esperada ajustada)'
                  : 'materialidad de ejecución'
              }}
              ÷ factor de confiabilidad. Cada tantas unidades monetarias se elige una.
            </li>
            <li data-testid="paso-tamano">
              <strong>Tamaño de la muestra: {{ calculo.tamanoMuestra }}</strong>
              — población sujeta a muestreo ÷ intervalo, redondeado hacia arriba. Son unidades monetarias:
              un saldo mayor que el intervalo cubre varias y se examina una sola vez, así que las filas
              pueden ser menos.
            </li>
          </ol>
        </div>
        <p
          v-else
          class="text-xs text-surface-600 dark:text-surface-400"
          data-testid="calculo-pendiente"
        >
          Cuando indiques la materialidad de ejecución y el riesgo de incorrección material, aquí aparecerá
          cómo se calcula el tamaño de la muestra.
        </p>

        <!-- Lo que devuelve el servidor tras ejecutar; vacío hasta entonces. -->
        <div
          v-if="ejecucion"
          class="rounded-lg bg-surface-100 dark:bg-surface-800 p-3 flex flex-wrap gap-x-6 gap-y-1 text-sm"
          data-testid="ejecucion"
        >
          <span>
            <span class="text-surface-600 dark:text-surface-400">Elementos seleccionados:</span>
            <strong class="tabular-nums ml-1">{{ ejecucion.elementosSeleccionados }}</strong>
          </span>
          <span>
            <span class="text-surface-600 dark:text-surface-400">Arranque aleatorio:</span>
            <strong class="tabular-nums ml-1">{{ formatearMonto(ejecucion.arranqueAleatorio) }}</strong>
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
