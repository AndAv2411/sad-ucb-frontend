<script setup lang="ts">
import { computed, reactive, ref, watch } from 'vue'
import Button from 'primevue/button'
import Checkbox from 'primevue/checkbox'
import InputText from 'primevue/inputtext'
import Textarea from 'primevue/textarea'
import Message from 'primevue/message'
import CampoNumero from '@/components/CampoNumero.vue'
import EsqueletoFormulario from '@/components/esqueleto/EsqueletoFormulario.vue'
import ErrorDeCarga from '@/components/ErrorDeCarga.vue'
import AvisoConflicto from '@/components/fase/AvisoConflicto.vue'
import { useEjecutarMuestreo, useGuardarMuestreo, useMuestreo } from '@/composables/useMuestreo'
import { useCambiosSinGuardar } from '@/composables/useCambiosSinGuardar'
import { configuracionMuestreoSchema } from '@/schemas/muestreo'
import { motivoJustificacionInsuficiente, nuevaSemilla, registrosQuePuedenSalir } from '@/lib/muestreo'
import { esConflictoDeEdicion, mensajeError } from '@/lib/errores'
import { toastExito } from '@/lib/toast'
import type { MuestreoGuardar } from '@/api/muestreo'

/**
 * Paso 2 de un muestreo (4.2): la ficha de la prueba y el **sorteo**.
 *
 * Muestreo aleatorio simple de registros, como el "Random Record Sampling" de IDEA (acordado con
 * auditoría, 2026-09-30). Los parámetros son los mismos que pide IDEA:
 *
 * - **tamaño**: cuántos registros sortear. Lo decide el auditor: no hay cálculo detrás;
 * - **semilla**: con la misma, sobre la misma población, sale la misma muestra. Si se deja vacía, el
 *   sistema genera una al sortear y la guarda; para reproducir una muestra anterior, se escribe la
 *   que se usó entonces;
 * - **registro inicial y final**: por defecto, toda la población;
 * - **permitir duplicados**: desmarcado, como en IDEA.
 *
 * Las partidas específicas marcadas en el paso 1 van enteras a la muestra y no entran al sorteo.
 *
 * "Sortear" guarda primero: si no, se sortearía con lo último guardado y no con lo que está en
 * pantalla.
 *
 * **Justificación del tamaño** (V75, sugerencia del tribunal del 2026-12-10, respaldada por el Dr. Mendoza): va junto
 * al tamaño y «Sortear» la exige; guardar sin ella sigue permitido. Cada sorteo queda en el historial con la
 * justificación de ese momento, para que el revisor la vea.
 */
const props = defineProps<{ muestreoId: number; bloqueado?: boolean }>()
const emit = defineEmits<{ ejecutado: [] }>()

const query = useMuestreo(() => props.muestreoId)
const guardar = useGuardarMuestreo(() => props.muestreoId)
const ejecutar = useEjecutarMuestreo(() => props.muestreoId)

const soloLectura = computed(() => props.bloqueado === true)
const errorGeneral = ref('')
const errores = ref<Record<string, string>>({})
/** 409 de bloqueo optimista: se resuelve recargando, no reintentando. */
const conflicto = ref(false)
const versionCargada = ref<string | null>(null)

const form = reactive({
  nombre: '',
  finalidadPrueba: '',
  cuentaExaminada: '',
  objetivoPrueba: '',
  poblacionProbada: '',
  unidadMuestreo: '',
  procedimiento: '',
  definicionError: '',
  justificacion: '',
  tamanoMuestra: null as number | null,
  semilla: null as number | null,
  registroDesde: null as number | null,
  registroHasta: null as number | null,
  permitirDuplicados: false,
})

const { hayCambios, marcarGuardado } = useCambiosSinGuardar(form, () => guardarFormulario({ silencioso: true }))

watch(
  () => query.data.value,
  (d) => {
    if (!d) return
    versionCargada.value = d.version
    form.nombre = d.nombre
    form.finalidadPrueba = d.finalidadPrueba ?? ''
    form.cuentaExaminada = d.cuentaExaminada ?? ''
    form.objetivoPrueba = d.objetivoPrueba ?? ''
    form.poblacionProbada = d.poblacionProbada ?? ''
    form.unidadMuestreo = d.unidadMuestreo ?? ''
    form.procedimiento = d.procedimiento ?? ''
    form.definicionError = d.definicionError ?? ''
    form.justificacion = d.justificacion ?? ''
    form.tamanoMuestra = d.tamanoMuestra
    form.semilla = d.semilla
    form.registroDesde = d.registroDesde
    form.registroHasta = d.registroHasta
    form.permitirDuplicados = d.permitirDuplicados
    marcarGuardado()
  },
  { immediate: true },
)

const total = computed(() => query.data.value?.totalRegistrosPoblacion ?? 0)
const hayPoblacion = computed(() => total.value > 0)

/** Cuántos registros del rango en pantalla pueden salir: los del rango, menos las partidas específicas. */
const puedenSalir = computed(() => {
  const d = query.data.value
  if (!d) return 0
  // Con los parámetros guardados el backend da el número exacto; con otros, se estima con el rango.
  const mismosQueLoGuardado = d.registroDesde === form.registroDesde && d.registroHasta === form.registroHasta
  if (mismosQueLoGuardado) return d.registrosElegibles
  return registrosQuePuedenSalir(total.value, form.registroDesde, form.registroHasta, d.posicionesPartidas ?? [])
})

/** " (3 son partidas específicas y no entran)", o nada. */
const textoEspecificas = computed(() => {
  const n = query.data.value?.partidasEspecificas ?? 0
  if (!n) return ''
  return ` (${n} ${n === 1 ? 'es partida específica' : 'son partidas específicas'} y no entran)`
})

const FICHA = [
  { clave: 'finalidadPrueba', etiqueta: 'Finalidad de la prueba' },
  { clave: 'cuentaExaminada', etiqueta: 'Cuenta examinada' },
  { clave: 'objetivoPrueba', etiqueta: 'Objetivo de la prueba' },
  { clave: 'poblacionProbada', etiqueta: 'Población probada' },
  { clave: 'unidadMuestreo', etiqueta: 'Unidad de muestreo' },
  { clave: 'procedimiento', etiqueta: 'Procedimiento' },
  { clave: 'definicionError', etiqueta: 'Definición de error' },
] as const

function onGenerarSemilla() {
  form.semilla = nuevaSemilla()
}

function cuerpo(): MuestreoGuardar {
  const texto = (v: string) => v.trim() || null
  return {
    nombre: form.nombre.trim(),
    finalidadPrueba: texto(form.finalidadPrueba),
    cuentaExaminada: texto(form.cuentaExaminada),
    objetivoPrueba: texto(form.objetivoPrueba),
    poblacionProbada: texto(form.poblacionProbada),
    unidadMuestreo: texto(form.unidadMuestreo),
    procedimiento: texto(form.procedimiento),
    definicionError: texto(form.definicionError),
    justificacion: texto(form.justificacion),
    tamanoMuestra: form.tamanoMuestra,
    semilla: form.semilla,
    registroDesde: form.registroDesde,
    registroHasta: form.registroHasta,
    permitirDuplicados: form.permitirDuplicados,
    version: versionCargada.value,
  }
}

function validar(): boolean {
  errores.value = {}
  const r = configuracionMuestreoSchema.safeParse(form)
  if (!r.success) {
    for (const issue of r.error.issues) {
      const campo = issue.path.join('.')
      errores.value[campo] ??= issue.message
    }
  }
  // El rango tiene que caber en la población (2026-10-08): el backend también lo rechaza al guardar.
  if (hayPoblacion.value) {
    const fuera = (v: number | null) => v != null && v > total.value
    if (fuera(form.registroDesde)) errores.value.registroDesde ??= `La población tiene ${total.value} registros`
    if (fuera(form.registroHasta)) errores.value.registroHasta ??= `La población tiene ${total.value} registros`
  }
  return Object.keys(errores.value).length === 0
}

/** Para sortear, además: tiene que haber tamaño, y el rango tiene que caber en la población. */
function validarParaSortear(): boolean {
  if (!validar()) return false
  if (form.tamanoMuestra == null) errores.value.tamanoMuestra = 'Indica cuántos registros sortear'
  const sinJustificar = motivoJustificacionInsuficiente(form.justificacion)
  if (sinJustificar) errores.value.justificacion = sinJustificar
  if (form.registroHasta != null && form.registroHasta > total.value) {
    errores.value.registroHasta = `La población tiene ${total.value} registros`
  }
  return Object.keys(errores.value).length === 0
}

async function persistir() {
  const guardado = await guardar.mutateAsync(cuerpo())
  versionCargada.value = guardado.version
  marcarGuardado()
}

function mostrarFallo(e: unknown) {
  if (esConflictoDeEdicion(e)) conflicto.value = true
  else errorGeneral.value = mensajeError(e)
}

/** `silencioso`: sin toast (el guardado previo a "Preparado" o a cambiar de paso). */
async function guardarFormulario({ silencioso = false } = {}): Promise<boolean> {
  errorGeneral.value = ''
  conflicto.value = false
  if (!validar()) return false
  try {
    await persistir()
    if (!silencioso) toastExito('Se guardó el muestreo.', 'Muestreo')
    return true
  } catch (e) {
    mostrarFallo(e)
    return false
  }
}

async function onSortear() {
  errorGeneral.value = ''
  conflicto.value = false
  if (!validarParaSortear()) return
  try {
    await persistir()
    const r = await ejecutar.mutateAsync()
    toastExito(
      `Salieron ${r.sorteados} registros con la semilla ${r.semilla}` +
        (r.partidasEspecificas ? `, más ${r.partidasEspecificas} partidas específicas.` : '.'),
      'Sorteo hecho',
    )
    emit('ejecutado')
  } catch (e) {
    mostrarFallo(e)
  }
}

async function recargar() {
  conflicto.value = false
  await query.refetch()
}

const claseLabel = 'etiqueta-campo'
const claseAyuda = 'text-xs texto-secundario'
</script>

<template>
  <div class="flex flex-col gap-5">
    <EsqueletoFormulario v-if="query.isPending.value" :campos="4" />

    <ErrorDeCarga v-else-if="query.isError.value" :consulta="query" mensaje="No se pudo cargar el muestreo." />

    <form v-else class="flex flex-col gap-6" @submit.prevent="guardarFormulario()">
      <AvisoConflicto v-if="conflicto" @recargar="recargar" />
      <Message v-if="errorGeneral" severity="error" size="small" @close="errorGeneral = ''">{{ errorGeneral }}</Message>

      <Message v-if="!hayPoblacion" severity="warn" size="small" :closable="false">
        Primero carga la población en el paso anterior: sin ella no hay nada que sortear.
      </Message>

      <!-- ---------- Parámetros del sorteo: los de IDEA ---------- -->
      <section class="flex flex-col gap-4" data-testid="parametros-sorteo">
        <div>
          <h3 :class="claseLabel">Sorteo</h3>
          <p :class="claseAyuda" class="mt-0.5">
            Muestreo aleatorio simple de registros, como en IDEA. Con la misma población, las mismas partidas
            específicas, el mismo tamaño, el mismo rango y la misma semilla, sale siempre la misma muestra.
          </p>
        </div>

        <div class="grid gap-4 sm:grid-cols-2">
          <div class="flex flex-col gap-1.5">
            <label for="tamanoMuestra" :class="claseLabel">Tamaño de la muestra</label>
            <CampoNumero
              input-id="tamanoMuestra"
              v-model="form.tamanoMuestra"
              :max-fraction-digits="0"
              :disabled="soloLectura"
              :invalid="!!errores.tamanoMuestra"
            />
            <Message v-if="errores.tamanoMuestra" severity="error" size="small" variant="simple">
              {{ errores.tamanoMuestra }}
            </Message>
            <p v-else-if="hayPoblacion" :class="claseAyuda" data-testid="pueden-salir">
              Pueden salir {{ puedenSalir }} de {{ total }} registros{{ textoEspecificas }}.
            </p>
          </div>

          <div class="flex flex-col gap-1.5">
            <label for="semilla" :class="claseLabel">Semilla</label>
            <div class="flex gap-2">
              <CampoNumero
                input-id="semilla"
                v-model="form.semilla"
                :max-fraction-digits="0"
                :use-grouping="false"
                :disabled="soloLectura"
                :invalid="!!errores.semilla"
                placeholder="Se genera al sortear"
                class="flex-1"
              />
              <Button
                v-if="!soloLectura"
                type="button"
                label="Generar"
                icon="pi pi-refresh"
                severity="secondary"
                outlined
                data-testid="generar-semilla"
                @click="onGenerarSemilla"
              />
            </div>
            <Message v-if="errores.semilla" severity="error" size="small" variant="simple">{{ errores.semilla }}</Message>
            <!-- Piloto, 2026-10-23: una participante no entendió qué es la semilla; la ayuda decía solo para qué sirve. -->
            <p v-else :class="claseAyuda" data-testid="ayuda-semilla">
              Número que fija el sorteo: con la misma semilla y los mismos datos sale siempre la misma muestra, así
              cualquiera puede repetirla. Puedes escribir cualquier número entero o pulsar «Generar» para que el sistema
              elija uno al azar; si lo dejas vacío, se genera al sortear.
            </p>
          </div>

          <div class="flex flex-col gap-1.5">
            <label for="registroDesde" :class="claseLabel">Registro inicial</label>
            <CampoNumero
              input-id="registroDesde"
              v-model="form.registroDesde"
              :max-fraction-digits="0"
              :disabled="soloLectura"
              :invalid="!!errores.registroDesde"
              placeholder="1"
            />
            <Message v-if="errores.registroDesde" severity="error" size="small" variant="simple">
              {{ errores.registroDesde }}
            </Message>
          </div>

          <div class="flex flex-col gap-1.5">
            <label for="registroHasta" :class="claseLabel">Registro final</label>
            <CampoNumero
              input-id="registroHasta"
              v-model="form.registroHasta"
              :max-fraction-digits="0"
              :disabled="soloLectura"
              :invalid="!!errores.registroHasta"
              :placeholder="hayPoblacion ? String(total) : 'El último'"
            />
            <Message v-if="errores.registroHasta" severity="error" size="small" variant="simple">
              {{ errores.registroHasta }}
            </Message>
            <p v-else :class="claseAyuda">Vacíos, toda la población. Es el número de registro de la tabla del paso 1.</p>
          </div>
        </div>

        <div class="flex flex-col gap-1.5" data-testid="campo-justificacion">
          <label for="justificacion" :class="claseLabel">Justificación del tamaño y de las partidas específicas</label>
          <Textarea
            id="justificacion"
            v-model="form.justificacion"
            rows="3"
            auto-resize
            fluid
            :disabled="soloLectura"
            :invalid="!!errores.justificacion"
          />
          <Message v-if="errores.justificacion" severity="error" size="small" variant="simple">
            {{ errores.justificacion }}
          </Message>
          <p v-else :class="claseAyuda">
            Obligatoria para sortear: por qué ese tamaño y esas partidas; queda en el historial para el revisor (NIA 230).
          </p>
        </div>

        <div class="flex items-center gap-2">
          <Checkbox
            input-id="permitirDuplicados"
            v-model="form.permitirDuplicados"
            binary
            :disabled="soloLectura"
          />
          <label for="permitirDuplicados" class="text-sm">Permitir registros duplicados</label>
        </div>
      </section>

      <!-- ---------- Ficha de la prueba ---------- -->
      <section class="flex flex-col gap-4">
        <div>
          <h3 :class="claseLabel">Ficha de la prueba</h3>
          <p :class="claseAyuda" class="mt-0.5">Describe qué prueba es. No entra en el sorteo.</p>
        </div>

        <div class="flex flex-col gap-1.5">
          <label for="nombreDelMuestreo" :class="claseLabel">Nombre del muestreo</label>
          <InputText
            id="nombreDelMuestreo"
            v-model="form.nombre"
            fluid
            :disabled="soloLectura"
            :invalid="!!errores.nombre"
          />
          <Message v-if="errores.nombre" severity="error" size="small" variant="simple">{{ errores.nombre }}</Message>
        </div>

        <div class="grid gap-4 sm:grid-cols-2">
          <div v-for="campo in FICHA" :key="campo.clave" class="flex flex-col gap-1.5">
            <label :for="campo.clave" :class="claseLabel">{{ campo.etiqueta }}</label>
            <Textarea
              :id="campo.clave"
              v-model="form[campo.clave]"
              rows="2"
              auto-resize
              fluid
              :disabled="soloLectura"
              :invalid="!!errores[campo.clave]"
            />
            <Message v-if="errores[campo.clave]" severity="error" size="small" variant="simple">
              {{ errores[campo.clave] }}
            </Message>
          </div>
        </div>

      </section>

      <div v-if="!soloLectura" class="flex flex-wrap items-center justify-end gap-3">
        <span v-if="hayCambios" :class="claseAyuda">Hay cambios sin guardar.</span>
        <Button type="submit" label="Guardar" icon="pi pi-save" outlined :loading="guardar.isPending.value" />
        <Button
          type="button"
          label="Sortear"
          icon="pi pi-play"
          :disabled="!hayPoblacion"
          :loading="ejecutar.isPending.value"
          data-testid="sortear"
          @click="onSortear"
        />
      </div>
    </form>
  </div>
</template>
