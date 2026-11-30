<script setup lang="ts">
import { computed, onBeforeUnmount, ref, watch } from 'vue'
import Dialog from 'primevue/dialog'
import Button from 'primevue/button'
import Tag from 'primevue/tag'
import Message from 'primevue/message'
import Select from 'primevue/select'
import EsperaIa from '@/components/fase/EsperaIa.vue'
import UsoConsultasIa from '@/components/fase/UsoConsultasIa.vue'
import ConfirmarConsultaIa from '@/components/fase/ConfirmarConsultaIa.vue'
import JustificarAceptacion from '@/components/fase/JustificarAceptacion.vue'
import { useUsoConsultasIa } from '@/composables/useConsultasIa'
import { useCrearPregunta, useSeccionesCuestionario } from '@/composables/usePreguntasCuestionario'
import { consultaIa, consultar as consultarIa, decidirSugerencia, type DecisionSugerencia } from '@/lib/consultasIa'
import { avisoRespaldo, sinRespaldoNormativo } from '@/lib/ia'
import { formatearHora } from '@/lib/fecha'
import { toastExito } from '@/lib/toast'
import { sugerirPreguntas, type SugerenciaPregunta, type SugerenciasPregunta } from '@/api/preguntasCuestionario'
import { clavePreguntasIa, mensajeAlAgregarSugerencia } from '@/lib/cuestionario'

/**
 * Preguntas sugeridas por la IA para el cuestionario de control interno de la 3.1 (pedido del Dr. Mendoza, V74).
 *
 * Mismo candado que las sugerencias de 4.3, 5.1 y 5.3: nada está guardado, y cada pregunta se agrega —diciendo por
 * qué— o se descarta. La agregada entra como cualquier otra, **pendiente** de revisión y con la marca «IA», al final del
 * ciclo (o de las sin ciclo); si hay que retocarla, se edita en la lista, sin perder la marca. Se consulta por ciclo: la
 * consulta de cada ciclo se guarda aparte.
 *
 * **Secciones** (2026-11-30, decisión del autor): la IA no las conoce; quien agrega elige en «Agregar a» en qué sección
 * del ciclo entra la pregunta, como al escribirla. El selector aparece solo si el ciclo tiene secciones.
 */
const props = defineProps<{ faseId: number; ciclo: { id: number; nombre: string } | null }>()
const visible = defineModel<boolean>('visible', { required: true })

const crear = useCrearPregunta(() => props.faseId)
const cicloId = computed(() => props.ciclo?.id ?? null)

/** Vive fuera del componente (`lib/consultasIa.ts`): si se sale y se vuelve, se ve el avance o el resultado. */
const clave = computed(() => clavePreguntasIa(props.faseId, cicloId.value))
const consulta = computed(() => consultaIa<SugerenciasPregunta>(clave.value))
const consultando = computed(() => consulta.value.consultando)
const { uso, agotadas, refrescar } = useUsoConsultasIa(() => props.faseId)
const resultado = computed(() => consulta.value.resultado)
/** El error de agregar una sugerencia; el de la consulta lo guarda la propia consulta. */
const errorAccion = ref('')
const error = computed(() => errorAccion.value || consulta.value.error)
const agregando = ref<number | null>(null)
/** La tarjeta que tiene abierto el campo de la justificación. Una a la vez. */
const justificando = ref<number | null>(null)

const destino = computed(() => (props.ciclo ? `del ciclo ${props.ciclo.nombre}` : 'sin ciclo'))

// --- Sección de destino ---------------------------------------------------------

const secciones = useSeccionesCuestionario(() => props.faseId)
const seccionesDelCiclo = computed(() => (secciones.data.value ?? []).filter((s) => s.cicloId === cicloId.value))
/** PrimeVue no muestra una opción de valor `null`: «Sin sección» lleva una clave propia, como en la lista. */
const SIN_SECCION = 'sin-seccion'
const seccionElegida = ref<number | typeof SIN_SECCION>(SIN_SECCION)
const opcionesSeccion = computed(() => [
  { valor: SIN_SECCION, etiqueta: 'Sin sección' },
  ...seccionesDelCiclo.value.map((s) => ({ valor: s.id, etiqueta: s.nombre })),
])
// Si la sección elegida se borra mientras el diálogo está abierto, vuelve a «Sin sección».
watch(seccionesDelCiclo, (lista) => {
  if (seccionElegida.value !== SIN_SECCION && !lista.some((s) => s.id === seccionElegida.value)) {
    seccionElegida.value = SIN_SECCION
  }
})
const seccionId = computed(() => (seccionElegida.value === SIN_SECCION ? null : seccionElegida.value))
const nombreSeccion = computed(() => seccionesDelCiclo.value.find((s) => s.id === seccionId.value)?.nombre ?? null)

interface Item {
  clave: number
  sugerencia: SugerenciaPregunta
  decision: DecisionSugerencia
}

const items = computed<Item[]>(() =>
  (resultado.value?.sugerencias ?? []).map((sugerencia, i) => ({
    clave: i,
    sugerencia,
    decision: consulta.value.decisiones[i] ?? 'pendiente',
  })),
)
const pendientes = computed(() => items.value.filter((i) => i.decision === 'pendiente'))
const agregadas = computed(() => items.value.filter((i) => i.decision === 'aceptada').length)
const descartadas = computed(() => items.value.filter((i) => i.decision === 'descartada').length)

// --- Consulta -----------------------------------------------------------------

/** Segundos desde que empezó la consulta, contados desde su inicio real. */
const ahora = ref(Date.now())
const segundos = computed(() =>
  consulta.value.iniciadaEn ? Math.max(0, Math.floor((ahora.value - consulta.value.iniciadaEn) / 1000)) : 0,
)
let reloj: ReturnType<typeof setInterval> | undefined

function pararReloj() {
  if (reloj) clearInterval(reloj)
  reloj = undefined
}

watch(
  consultando,
  (enCurso) => {
    pararReloj()
    if (enCurso) {
      ahora.value = Date.now()
      reloj = setInterval(() => (ahora.value = Date.now()), 1000)
    }
  },
  { immediate: true },
)

onBeforeUnmount(pararReloj)

/** Si ya hay una en curso para este ciclo, no lanza otra. */
function consultar() {
  confirmando.value = false
  errorAccion.value = ''
  justificando.value = null
  void consultarIa(clave.value, () => sugerirPreguntas(props.faseId, cicloId.value)).finally(refrescar)
}

/**
 * Antes de consultar se confirma (pedido del autor, 2026-11-30): cada consulta gasta una de las del proyecto. Al abrir
 * sin sugerencias, la confirmación se ve sola; «Volver a consultar» y «Reintentar» la vuelven a mostrar.
 */
const confirmando = ref(false)
watch(visible, (v) => {
  if (!v) confirmando.value = false
})

// --- Decisiones ---------------------------------------------------------------

function decidir(indice: number, decision: DecisionSugerencia) {
  decidirSugerencia(clave.value, indice, decision)
}

async function agregar(item: Item, justificacion: string) {
  agregando.value = item.clave
  errorAccion.value = ''
  const s = item.sugerencia
  // La sección se fija acá: si se cambia «Agregar a» mientras se guarda, el aviso tiene que nombrar la que se mandó.
  const destinoSeccion = seccionId.value
  const nombreDestino = nombreSeccion.value
  try {
    await crear.mutateAsync({
      cicloId: cicloId.value,
      seccionId: destinoSeccion,
      texto: s.pregunta,
      sugeridoPorIa: true,
      fuente: s.fuente,
      sinRespaldoNormativo: sinRespaldoNormativo({ referenciaNia: s.fuente }),
      justificacionAceptacion: justificacion,
    })
    justificando.value = null
    decidir(item.clave, 'aceptada')
    toastExito(
      `Se agregó ${nombreDestino ? `a la sección «${nombreDestino}»` : 'al cuestionario'} con la marca «IA», ` +
        'pendiente de revisión.',
      'Pregunta agregada',
    )
  } catch (e) {
    errorAccion.value = mensajeAlAgregarSugerencia(e)
  } finally {
    agregando.value = null
  }
}
</script>

<template>
  <Dialog
    v-model:visible="visible"
    modal
    :header="`Preguntas sugeridas con IA ${destino}`"
    class="w-[min(44rem,94vw)]"
    data-testid="dialogo-sugerencias-preguntas"
  >
    <div class="flex flex-col gap-4">
      <Message severity="info" size="small" data-testid="candado">
        La IA sugiere; tú decides. Nada se guarda hasta que agregues una pregunta y expliques por qué; entra pendiente de
        revisión y con la marca «IA».
      </Message>
      <UsoConsultasIa v-if="!error && resultado" :uso="uso" />
      <ConfirmarConsultaIa
        v-if="!consultando && (confirmando || (!resultado && !error))"
        :tarea="`proponer preguntas de control interno ${destino}`"
        :uso="uso"
        :agotadas="agotadas"
        :nueva="confirmando && !!resultado"
        @consultar="consultar"
        @cancelar="confirmando = false"
      />

      <EsperaIa
        v-if="consultando"
        tarea="Buscando los controles más importantes para esta entidad."
        :segundos="segundos"
        estimado="menos de un minuto"
        data-testid="consultando"
      />

      <template v-else-if="error && !resultado">
        <Message severity="error" data-testid="error-consulta">
          {{ error }}
          <span class="block mt-1">Puedes seguir escribiendo las preguntas a mano.</span>
        </Message>
        <div v-if="!confirmando">
          <Button
            label="Reintentar"
            icon="pi pi-refresh"
            size="small"
            outlined
            :disabled="agotadas"
            data-testid="reintentar"
            @click="confirmando = true"
          />
        </div>
      </template>

      <template v-else-if="resultado">
        <Message v-if="error" severity="error" size="small">{{ error }}</Message>
        <Message
          v-if="avisoRespaldo(resultado.respaldo)"
          severity="warn"
          size="small"
          data-testid="aviso-respaldo"
        >
          {{ avisoRespaldo(resultado.respaldo) }}
        </Message>
        <div
          v-if="seccionesDelCiclo.length && pendientes.length"
          class="flex flex-wrap items-center gap-2"
          data-testid="destino-seccion"
        >
          <label :for="`seccion-sugerencias-${cicloId ?? 'sin-ciclo'}`" class="text-sm font-medium">Agregar a</label>
          <Select
            v-model="seccionElegida"
            :input-id="`seccion-sugerencias-${cicloId ?? 'sin-ciclo'}`"
            :options="opcionesSeccion"
            option-label="etiqueta"
            option-value="valor"
            size="small"
            class="min-w-48"
            data-testid="seccion-sugerencias"
          />
        </div>
        <p v-if="consulta.obtenidaEn" class="text-xs texto-secundario -mb-2" data-testid="hora-consulta">
          Si cambió algo del proyecto desde esta consulta ({{ formatearHora(consulta.obtenidaEn) }}), vuelve a consultar.
        </p>

        <p
          v-if="!resultado.sugerencias.length"
          class="text-sm text-surface-700 dark:text-surface-300"
          data-testid="sin-sugerencias"
        >
          La IA no encontró preguntas nuevas para sugerir.
        </p>
        <p
          v-else-if="!pendientes.length"
          class="text-sm text-surface-700 dark:text-surface-300"
          data-testid="todas-decididas"
        >
          Ya decidiste todas las sugerencias.
        </p>

        <ul class="flex flex-col gap-3" data-testid="sugerencias">
          <li
            v-for="item in pendientes"
            :key="item.clave"
            class="rounded-lg border border-surface-200 dark:border-surface-700 p-3 flex flex-col gap-2"
            data-testid="sugerencia"
          >
            <div class="flex items-start gap-2">
              <Tag value="IA" severity="info" class="text-xs shrink-0 mt-0.5" />
              <p class="font-medium text-surface-900 dark:text-surface-0" data-testid="texto-sugerido">
                {{ item.sugerencia.pregunta }}
              </p>
            </div>

            <p v-if="item.sugerencia.fuente" class="text-xs texto-secundario" data-testid="referencia">
              <i class="pi pi-book text-[0.7rem] mr-1" aria-hidden="true" />Fuente: {{ item.sugerencia.fuente }}
            </p>
            <p
              v-if="item.sugerencia.justificacion"
              class="text-sm text-surface-700 dark:text-surface-300"
              data-testid="justificacion"
            >
              <span class="font-medium">Por qué:</span> {{ item.sugerencia.justificacion }}
            </p>

            <JustificarAceptacion
              v-if="justificando === item.clave"
              :id-campo="`justificacion-pregunta-${cicloId ?? 'sin-ciclo'}-${item.clave}`"
              :cargando="agregando === item.clave"
              @confirmar="(texto) => agregar(item, texto)"
              @cancelar="justificando = null"
            />
            <div v-else class="flex flex-wrap justify-end gap-2">
              <Button
                label="Descartar"
                icon="pi pi-times"
                size="small"
                text
                severity="secondary"
                :disabled="agregando !== null"
                data-testid="descartar"
                @click="decidir(item.clave, 'descartada')"
              />
              <Button
                label="Agregar al cuestionario"
                icon="pi pi-check"
                size="small"
                :disabled="agregando !== null"
                data-testid="aceptar"
                @click="justificando = item.clave"
              />
            </div>
          </li>
        </ul>

        <p v-if="agregadas || descartadas" class="text-xs texto-secundario" data-testid="balance">
          {{ agregadas }} {{ agregadas === 1 ? 'agregada' : 'agregadas' }} ·
          {{ descartadas }} {{ descartadas === 1 ? 'descartada' : 'descartadas' }}
        </p>

        <details class="text-xs texto-secundario" data-testid="contexto">
          <summary class="cursor-pointer font-medium">Qué consultó la IA</summary>
          <ul class="mt-1 flex flex-col gap-0.5 pl-1">
            <li v-for="fuente in resultado.fuentesConsultadas" :key="fuente" data-testid="fuente">{{ fuente }}.</li>
            <li v-if="resultado.normasConsultadas.length">
              Fuentes de la base de conocimientos: {{ resultado.normasConsultadas.join(', ') }}.
            </li>
            <li v-else>Fuentes de la base de conocimientos: ninguna.</li>
            <li>Los nombres de la entidad y de las personas se enviaron ocultos. Modelo: {{ resultado.modelo }}.</li>
          </ul>
        </details>
      </template>
    </div>

    <template #footer>
      <Button
        v-if="resultado && !consultando && !confirmando"
        label="Volver a consultar"
        icon="pi pi-refresh"
        size="small"
        text
        severity="secondary"
        :disabled="agotadas"
        data-testid="reconsultar"
        @click="confirmando = true"
      />
      <Button label="Cerrar" size="small" text @click="visible = false" />
    </template>
  </Dialog>
</template>
