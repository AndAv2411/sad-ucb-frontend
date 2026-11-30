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
import { useCrearProcedimiento } from '@/composables/useProgramaAuditoria'
import {
  claveConsulta,
  consultaIa,
  consultar as consultarIa,
  decidirSugerencia,
  type DecisionSugerencia,
} from '@/lib/consultasIa'
import { avisoRespaldo, mensajeAlAceptar, sinRespaldoNormativo } from '@/lib/ia'
import { formatearHora } from '@/lib/fecha'
import { toastExito } from '@/lib/toast'
import { sugerenciaUbicada } from '@/lib/programa'
import {
  ETIQUETA_ASERCION,
  sugerirProcedimientos,
  type SugerenciaProcedimiento,
  type SugerenciasProcedimiento,
} from '@/api/programa'

/**
 * Sugerencias de procedimientos con IA (sub-fase 5.3): el punto 2 del **candado pedagógico**.
 *
 * Mismo trato que las sugerencias de riesgos de 4.3 (`SugerenciasRiesgoIa`): nada está guardado, y
 * cada sugerencia se acepta —diciendo por qué—, se edita antes de aceptarla en el diálogo del
 * procedimiento, o se descarta. Lo propio de acá: cada sugerencia dice **a qué riesgo responde**, y
 * la IA no consulta toda la matriz de una vez sino los riesgos que más lo necesitan (los que no
 * tienen procedimientos, y entre ellos los de mayor puntuación).
 */
const props = defineProps<{ faseId: number }>()
const visible = defineModel<boolean>('visible', { required: true })
const emit = defineEmits<{ editar: [sugerencia: SugerenciaProcedimiento, clave: number] }>()

const crear = useCrearProcedimiento(() => props.faseId)

/**
 * La consulta de esta sub-fase vive fuera del componente (`lib/consultasIa.ts`, 2026-09-29): si el
 * usuario cierra el diálogo y se va a otra pantalla mientras la IA trabaja, al volver ve el progreso
 * real o el resultado, con lo que ya había decidido. Antes se perdía, y la consulta nueva quedaba en
 * cola detrás de la anterior.
 */
const clave = computed(() => claveConsulta('procedimientos', props.faseId))
const consulta = computed(() => consultaIa<SugerenciasProcedimiento>(clave.value))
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
  sugerencia: SugerenciaProcedimiento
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
  void consultarIa(clave.value, () => sugerirProcedimientos(props.faseId)).finally(refrescar)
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
      procedimiento: s.procedimiento,
      riesgoId: s.riesgoId,
      cicloId: s.cicloId,
      cuenta: s.cicloId == null ? s.cuenta : null,
      aserciones: s.aserciones,
      responsable: null,
      referenciaPapelTrabajo: null,
      referenciaNia: s.referenciaNia,
      sugeridoPorIa: true,
      sinRespaldoNormativo: sinRespaldoNormativo(s),
      justificacionAceptacion: justificacion,
    })
    justificando.value = null
    decidir(item.clave, 'aceptada')
    toastExito('Se agregó al programa con la marca «IA».', 'Sugerencia aceptada')
  } catch (e) {
    errorAccion.value = mensajeAlAceptar(e)
  } finally {
    aceptando.value = null
  }
}

/** El programa la llama cuando el procedimiento editado a partir de una sugerencia se guardó. */
function marcarAceptada(clave: number) {
  decidir(clave, 'aceptada')
}

defineExpose({ marcarAceptada })
</script>

<template>
  <Dialog
    v-model:visible="visible"
    modal
    header="Sugerencias de procedimientos con IA"
    class="w-[min(46rem,94vw)]"
    data-testid="dialogo-sugerencias-procedimientos"
  >
    <div class="flex flex-col gap-4">
      <Message severity="info" size="small" data-testid="candado">
        La IA sugiere; tú decides. Nada se guarda hasta que aceptes una sugerencia y expliques por qué,
        y lo que aceptes queda marcado como «IA» en el programa.
      </Message>
      <UsoConsultasIa v-if="!error && resultado" :uso="uso" />
      <ConfirmarConsultaIa
        v-if="!consultando && (confirmando || (!resultado && !error))"
        tarea="proponer procedimientos para responder a los riesgos de la matriz"
        :uso="uso"
        :agotadas="agotadas"
        :nueva="confirmando && !!resultado"
        @consultar="consultar"
        @cancelar="confirmando = false"
      />

      <EsperaIa
        v-if="consultando"
        tarea="Buscando cómo responder a los riesgos de la matriz con procedimientos."
        :segundos="segundos"
        estimado="entre uno y dos minutos"
        data-testid="consultando"
      />

      <template v-else-if="error && !resultado">
        <Message severity="error" data-testid="error-consulta">
          {{ error }}
          <span class="block mt-1">Puedes seguir armando el programa a mano.</span>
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
          La IA no encontró procedimientos nuevos para sugerir.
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
            <p class="text-xs texto-secundario" data-testid="para-riesgo">
              <i class="pi pi-exclamation-triangle text-[0.7rem] mr-1" />Responde a:
              <span class="font-medium">{{ item.sugerencia.riesgoDescripcion }}</span>
            </p>
            <div class="flex items-start gap-2">
              <Tag value="IA" severity="info" class="text-xs shrink-0 mt-0.5" />
              <p class="font-medium text-surface-900 dark:text-surface-0">
                {{ item.sugerencia.procedimiento }}
              </p>
            </div>

            <div class="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs texto-secundario">
              <span v-if="item.sugerencia.aserciones.length">
                Aserción: {{ item.sugerencia.aserciones.map((a) => ETIQUETA_ASERCION[a]).join(', ') }}
              </span>
              <span v-else>Sin aserción: elígela al editar</span>
              <span v-if="item.sugerencia.cuenta" data-testid="cuenta-sugerida">
                <i class="pi pi-wallet text-[0.7rem] mr-1" />Cuenta: {{ item.sugerencia.cuenta }}
              </span>
              <span v-else-if="!sugerenciaUbicada(item.sugerencia)" data-testid="sin-ubicacion">
                Sin ciclo ni cuenta: elígelo al editar
              </span>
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

            <JustificarAceptacion
              v-if="justificando === item.clave"
              :id-campo="`justificacion-procedimiento-${item.clave}`"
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
                @click="emit('editar', item.sugerencia, item.clave)"
              />
              <!-- Sin ciclo ni cuenta no se puede guardar tal cual: solo «Editar y aceptar» (V52). -->
              <Button
                v-if="sugerenciaUbicada(item.sugerencia)"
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

        <p
          v-if="aceptadas || descartadas"
          class="text-xs texto-secundario"
          data-testid="balance"
        >
          {{ aceptadas }} {{ aceptadas === 1 ? 'aceptada' : 'aceptadas' }} ·
          {{ descartadas }} {{ descartadas === 1 ? 'descartada' : 'descartadas' }}
        </p>

        <Message
          v-if="resultado.riesgosSinConsultar"
          severity="secondary"
          size="small"
          data-testid="sin-consultar"
        >
          {{
            resultado.riesgosSinConsultar === 1
              ? 'Quedó 1 riesgo sin consultar'
              : `Quedaron ${resultado.riesgosSinConsultar} riesgos sin consultar`
          }}
          para que la respuesta no tarde demasiado. Cuando los de esta tanda tengan sus procedimientos,
          vuelve a consultar: la IA empieza por los riesgos que todavía no tienen ninguno.
        </Message>

        <details class="text-xs texto-secundario" data-testid="contexto">
          <summary class="cursor-pointer font-medium">Qué consultó la IA</summary>
          <ul class="mt-1 flex flex-col gap-0.5 pl-1">
            <li>
              Riesgos de 4.3:
              {{ resultado.riesgosConsultados.map((r) => r.descripcion).join(' · ') }}, con su
              detección aceptada y su estrategia de auditoría.
            </li>
            <li v-for="fuente in resultado.fuentesConsultadas" :key="fuente" data-testid="fuente">
              {{ fuente }}.
            </li>
            <li v-if="resultado.normasConsultadas.length">
              Fuentes de la base de conocimientos: {{ resultado.normasConsultadas.join(', ') }}.
            </li>
            <li v-else>Fuentes de la base de conocimientos: ninguna.</li>
            <li>
              Los nombres de la entidad y de las personas se enviaron ocultos. Modelo:
              {{ resultado.modelo }}.
            </li>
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
