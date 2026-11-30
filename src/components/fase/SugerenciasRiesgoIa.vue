<script setup lang="ts">
import { computed, onBeforeUnmount, ref, watch } from 'vue'
import Dialog from 'primevue/dialog'
import Button from 'primevue/button'
import Tag from 'primevue/tag'
import Message from 'primevue/message'
import EsperaIa from '@/components/fase/EsperaIa.vue'
import UsoConsultasIa from '@/components/fase/UsoConsultasIa.vue'
import ConfirmarConsultaIa from '@/components/fase/ConfirmarConsultaIa.vue'
import JustificarAceptacion from '@/components/fase/JustificarAceptacion.vue'
import { useUsoConsultasIa } from '@/composables/useConsultasIa'
import { useCrearRiesgo } from '@/composables/useRiesgos'
import { sugerirRiesgos } from '@/api/riesgos'
import {
  claveConsulta,
  consultaIa,
  consultar as consultarIa,
  decidirSugerencia,
  type DecisionSugerencia,
} from '@/lib/consultasIa'
import { bandaDeRiesgo, ETIQUETA_BANDA, SEVERIDAD_BANDA } from '@/lib/riesgo'
import { avisoRespaldo, mensajeAlAceptar, sinRespaldoNormativo } from '@/lib/ia'
import { formatearHora } from '@/lib/fecha'
import { toastExito } from '@/lib/toast'
import type { SugerenciaRiesgo, SugerenciasRiesgo } from '@/api/riesgos'

/**
 * Sugerencias de riesgos con IA (sub-fase 4.3): el punto 1 del **candado pedagógico**.
 *
 * La IA sugiere y el estudiante decide. Nada de lo que aparece acá está guardado: cada sugerencia
 * se **acepta** tal cual, se **edita** antes de aceptarla (en el diálogo normal del riesgo, que abre
 * la matriz) o se **descarta**. La que se acepta entra por el alta de siempre con la marca «IA».
 *
 * Aceptar pide **por qué** (2026-09-28): el botón abre el campo de la justificación dentro de la
 * tarjeta, y recién al confirmarla se guarda el riesgo. Queda con él y la ve quien revise.
 *
 * El resultado sobrevive a cerrar y reabrir el diálogo: cada consulta cuesta alrededor de un minuto
 * con el modelo local y queda en el registro académico, así que solo se repite si se pide.
 */
const props = defineProps<{ faseId: number }>()
const visible = defineModel<boolean>('visible', { required: true })
const emit = defineEmits<{ editar: [sugerencia: SugerenciaRiesgo, clave: number] }>()

const crear = useCrearRiesgo(() => props.faseId)

/**
 * La consulta de esta sub-fase vive fuera del componente (`lib/consultasIa.ts`, 2026-09-29): si el
 * usuario cierra el diálogo y se va a otra pantalla mientras la IA trabaja, al volver ve el progreso
 * real o el resultado, con lo que ya había decidido. Antes se perdía, y la consulta nueva quedaba en
 * cola detrás de la anterior.
 */
const clave = computed(() => claveConsulta('riesgos', props.faseId))
const consulta = computed(() => consultaIa<SugerenciasRiesgo>(clave.value))
const consultando = computed(() => consulta.value.consultando)
const { uso, agotadas, refrescar } = useUsoConsultasIa(() => props.faseId)
const resultado = computed(() => consulta.value.resultado)
/** El error de aceptar una sugerencia; el de la consulta lo guarda la propia consulta. */
const errorAccion = ref('')
const error = computed(() => errorAccion.value || consulta.value.error)
const aceptando = ref<number | null>(null)
/** La tarjeta que tiene abierto el campo de la justificación. Una a la vez. */
const justificando = ref<number | null>(null)

interface Item {
  clave: number
  sugerencia: SugerenciaRiesgo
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
const aceptadas = computed(() => items.value.filter((i) => i.decision === 'aceptada').length)
const descartadas = computed(() => items.value.filter((i) => i.decision === 'descartada').length)

// --- Consulta -----------------------------------------------------------------

/**
 * Segundos desde que empezó la consulta, contados desde su inicio real: si se sale y se vuelve a
 * mitad de camino, el contador sigue donde iba en vez de arrancar de cero.
 */
const ahora = ref(Date.now())
const segundos = computed(() =>
  consulta.value.iniciadaEn
    ? Math.max(0, Math.floor((ahora.value - consulta.value.iniciadaEn) / 1000))
    : 0,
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

/** Si ya hay una en curso para esta sub-fase, no lanza otra. */
function consultar() {
  confirmando.value = false
  errorAccion.value = ''
  justificando.value = null
  void consultarIa(clave.value, () => sugerirRiesgos(props.faseId)).finally(refrescar)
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

async function aceptar(item: Item, justificacion: string) {
  aceptando.value = item.clave
  errorAccion.value = ''
  const s = item.sugerencia
  try {
    await crear.mutateAsync({
      descripcion: s.descripcion,
      cicloId: s.cicloId,
      manejoRiesgo: null,
      impacto: s.impacto,
      probabilidad: s.probabilidad,
      estrategiaControl: null,
      comentarios: null,
      justificacionNivel: s.justificacionNivel,
      referenciaNia: s.referenciaNia,
      riesgoControl: null,
      riesgoDeteccion: null,
      sugeridoPorIa: true,
      sinRespaldoNormativo: sinRespaldoNormativo(s),
      justificacionAceptacion: justificacion,
    })
    justificando.value = null
    decidir(item.clave, 'aceptada')
    toastExito('Se agregó a la matriz con la marca «IA».', 'Sugerencia aceptada')
  } catch (e) {
    errorAccion.value = mensajeAlAceptar(e)
  } finally {
    aceptando.value = null
  }
}

function editar(item: Item) {
  emit('editar', item.sugerencia, item.clave)
}

/** La matriz la llama cuando el riesgo editado a partir de una sugerencia se guardó. */
function marcarAceptada(clave: number) {
  decidir(clave, 'aceptada')
}

defineExpose({ marcarAceptada })

function puntuacion(s: SugerenciaRiesgo) {
  return s.impacto && s.probabilidad ? s.impacto * s.probabilidad : null
}
</script>

<template>
  <Dialog
    v-model:visible="visible"
    modal
    header="Sugerencias de riesgos con IA"
    class="w-[min(46rem,94vw)]"
    data-testid="dialogo-sugerencias"
  >
    <div class="flex flex-col gap-4">
      <!-- El candado, dicho en una línea: es lo primero que tiene que quedar claro. -->
      <Message severity="info" size="small" data-testid="candado">
        La IA sugiere; tú decides. Nada se guarda hasta que aceptes una sugerencia, y lo que aceptes
        queda marcado como «IA» en la matriz.
      </Message>
      <UsoConsultasIa v-if="!error && resultado" :uso="uso" />
      <ConfirmarConsultaIa
        v-if="!consultando && (confirmando || (!resultado && !error))"
        tarea="proponer riesgos a partir del perfil de la entidad, los cuestionarios y el contexto del proyecto"
        :uso="uso"
        :agotadas="agotadas"
        :nueva="confirmando && !!resultado"
        @consultar="consultar"
        @cancelar="confirmando = false"
      />

      <EsperaIa
        v-if="consultando"
        tarea="Leyendo el perfil de la entidad y los cuestionarios para proponer riesgos."
        :segundos="segundos"
        estimado="alrededor de un minuto"
        data-testid="consultando"
      />

      <template v-else-if="error && !resultado">
        <Message severity="error" data-testid="error-consulta">
          {{ error }}
          <span class="block mt-1">Puedes seguir registrando los riesgos a mano.</span>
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
        <!-- Sin base de conocimientos la IA sugiere igual (2026-10-08): que se sepa cuánto respaldo tienen. -->
        <Message
          v-if="avisoRespaldo(resultado.respaldo)"
          severity="warn"
          size="small"
          data-testid="aviso-respaldo"
        >
          {{ avisoRespaldo(resultado.respaldo) }}
        </Message>
        <p v-if="consulta.obtenidaEn" class="text-xs texto-secundario -mb-2" data-testid="hora-consulta">
          Si cambió algo del proyecto desde esta consulta ({{ formatearHora(consulta.obtenidaEn) }}), vuelve a consultar.
        </p>

        <p
          v-if="!resultado.sugerencias.length"
          class="text-sm text-surface-700 dark:text-surface-300"
          data-testid="sin-sugerencias"
        >
          La IA no encontró riesgos nuevos para sugerir con el contexto disponible.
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
              <p class="font-medium text-surface-900 dark:text-surface-0">
                {{ item.sugerencia.descripcion }}
              </p>
            </div>

            <div class="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs texto-secundario">
              <span v-if="item.sugerencia.cicloNombre" data-testid="ciclo">Ciclo: {{ item.sugerencia.cicloNombre }}</span>
              <span v-if="puntuacion(item.sugerencia)" class="flex items-center gap-1.5">
                <span class="tabular-nums">
                  Impacto {{ item.sugerencia.impacto }} × probabilidad {{ item.sugerencia.probabilidad }}
                </span>
                <Tag
                  :value="`${puntuacion(item.sugerencia)} · ${ETIQUETA_BANDA[bandaDeRiesgo(puntuacion(item.sugerencia)!)]}`"
                  :severity="SEVERIDAD_BANDA[bandaDeRiesgo(puntuacion(item.sugerencia)!)]"
                  class="text-xs"
                />
              </span>
              <span v-else>Sin valorar: la IA no dio impacto y probabilidad</span>
              <span v-if="item.sugerencia.referenciaNia" data-testid="referencia">
                <i class="pi pi-book text-[0.7rem] mr-1" />{{ item.sugerencia.referenciaNia }}
              </span>
            </div>

            <p
              v-if="item.sugerencia.justificacion"
              class="text-sm text-surface-700 dark:text-surface-300"
              data-testid="justificacion"
            >
              <span class="font-medium">Por qué:</span> {{ item.sugerencia.justificacion }}
            </p>
            <p
              v-if="item.sugerencia.justificacionNivel"
              class="text-sm text-surface-700 dark:text-surface-300"
              data-testid="justificacion-nivel"
            >
              <span class="font-medium">Por qué ese nivel:</span> {{ item.sugerencia.justificacionNivel }}
            </p>

            <JustificarAceptacion
              v-if="justificando === item.clave"
              :id-campo="`justificacion-sugerencia-${item.clave}`"
              :cargando="aceptando === item.clave"
              @confirmar="(texto) => aceptar(item, texto)"
              @cancelar="justificando = null"
            />
            <div v-else class="flex flex-wrap justify-end gap-2">
              <Button
                label="Descartar"
                icon="pi pi-times"
                size="small"
                text
                severity="secondary"
                :disabled="aceptando !== null"
                data-testid="descartar"
                @click="decidir(item.clave, 'descartada')"
              />
              <Button
                label="Editar y aceptar"
                icon="pi pi-pencil"
                size="small"
                outlined
                :disabled="aceptando !== null"
                data-testid="editar"
                @click="editar(item)"
              />
              <Button
                label="Aceptar"
                icon="pi pi-check"
                size="small"
                :disabled="aceptando !== null"
                data-testid="aceptar"
                @click="justificando = item.clave"
              />
            </div>
          </li>
        </ul>

        <p v-if="aceptadas || descartadas" class="text-xs texto-secundario" data-testid="balance">
          {{ aceptadas }} {{ aceptadas === 1 ? 'aceptada' : 'aceptadas' }} ·
          {{ descartadas }} {{ descartadas === 1 ? 'descartada' : 'descartadas' }}
        </p>

        <!-- Qué leyó la IA: sin esto, una sugerencia floja no se puede distinguir de un contexto pobre. -->
        <Message
          v-if="resultado.cuestionariosOmitidos.length"
          severity="warn"
          size="small"
          data-testid="omitidos"
        >
          La IA no pudo leer {{ resultado.cuestionariosOmitidos.length === 1 ? 'un cuestionario' : `${resultado.cuestionariosOmitidos.length} cuestionarios` }}:
          <ul class="mt-1 list-disc pl-5">
            <li v-for="o in resultado.cuestionariosOmitidos" :key="o.nombreArchivo">
              <span class="font-medium">{{ o.nombreArchivo }}</span>: {{ o.motivo }}
            </li>
          </ul>
        </Message>
        <Message
          v-else-if="!resultado.cuestionariosLeidos.length"
          severity="secondary"
          size="small"
          data-testid="sin-cuestionarios"
        >
          No hay cuestionarios de control interno en 3.1: las sugerencias salen solo del perfil de la
          entidad (1.1 y 1.2).
        </Message>

        <details class="text-xs texto-secundario" data-testid="contexto">
          <summary class="cursor-pointer font-medium">Qué consultó la IA</summary>
          <ul class="mt-1 flex flex-col gap-0.5 pl-1">
            <li>Perfil de la entidad de 1.1 y 1.2.</li>
            <li v-for="fuente in resultado.fuentesConsultadas" :key="fuente" data-testid="fuente">
              {{ fuente }}.
            </li>
            <li v-if="resultado.cuestionariosLeidos.length">
              Cuestionarios: {{ resultado.cuestionariosLeidos.join(', ') }}.
            </li>
            <li v-if="resultado.normasConsultadas.length">
              Fuentes de la base de conocimientos: {{ resultado.normasConsultadas.join(', ') }}.
            </li>
            <li v-else>Fuentes de la base de conocimientos: ninguna.</li>
            <li v-if="resultado.contextoRecortado">
              Parte del texto no entró en lo que el modelo puede leer de una vez, y se usó el comienzo.
            </li>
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
