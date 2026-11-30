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
import { useCrearAsuntoClave } from '@/composables/useAsuntosClave'
import {
  claveConsulta,
  consultaIa,
  consultar as consultarIa,
  decidirSugerencia,
  type DecisionSugerencia,
} from '@/lib/consultasIa'
import { CAMPOS_ASUNTO } from '@/lib/asuntosClave'
import { avisoRespaldo, mensajeAlAceptar, sinRespaldoNormativo } from '@/lib/ia'
import { formatearHora } from '@/lib/fecha'
import { toastExito } from '@/lib/toast'
import { sugerirAsuntosClave, type SugerenciaAsunto, type SugerenciasAsunto } from '@/api/asuntosClave'

/**
 * Sugerencias de asuntos clave con IA (sub-fase 5.1, B7c): el punto 3 del **candado pedagógico**.
 *
 * Mismo trato que las de 4.3 y 5.3: nada está guardado, y cada sugerencia se acepta —diciendo por qué—, se edita antes
 * de aceptarla en el diálogo del asunto, o se descarta. Lo propio de acá: cada sugerencia trae los tres campos de los
 * docentes, y uno puede llegar vacío («lo que dice la norma», si la IA nombró una norma que no estaba en lo que se le
 * entregó): se completa al editar.
 */
const props = defineProps<{ faseId: number }>()
const visible = defineModel<boolean>('visible', { required: true })
const emit = defineEmits<{ editar: [sugerencia: SugerenciaAsunto, clave: number] }>()

const crear = useCrearAsuntoClave(() => props.faseId)

/** Vive fuera del componente (`lib/consultasIa.ts`): si se sale y se vuelve, se ve el avance o el resultado. */
const clave = computed(() => claveConsulta('asuntos', props.faseId))
const consulta = computed(() => consultaIa<SugerenciasAsunto>(clave.value))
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
  sugerencia: SugerenciaAsunto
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

/** Si ya hay una en curso para esta sub-fase, no lanza otra. */
function consultar() {
  confirmando.value = false
  errorAccion.value = ''
  justificando.value = null
  void consultarIa(clave.value, () => sugerirAsuntosClave(props.faseId)).finally(refrescar)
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
      titulo: s.titulo,
      practicaEmpresa: s.practicaEmpresa,
      criterioNormativo: s.criterioNormativo,
      respuestaAuditor: s.respuestaAuditor,
      fuente: s.fuente,
      sugeridoPorIa: true,
      sinRespaldoNormativo: sinRespaldoNormativo({ referenciaNia: s.fuente }),
      justificacionAceptacion: justificacion,
    })
    justificando.value = null
    decidir(item.clave, 'aceptada')
    toastExito('Se agregó a los asuntos clave con la marca «IA».', 'Sugerencia aceptada')
  } catch (e) {
    errorAccion.value = mensajeAlAceptar(e)
  } finally {
    aceptando.value = null
  }
}

/** La 5.1 la llama cuando el asunto editado a partir de una sugerencia se guardó. */
function marcarAceptada(indice: number) {
  decidir(indice, 'aceptada')
}

defineExpose({ marcarAceptada })
</script>

<template>
  <Dialog
    v-model:visible="visible"
    modal
    header="Sugerencias de asuntos clave con IA"
    class="w-[min(46rem,94vw)]"
    data-testid="dialogo-sugerencias-asuntos"
  >
    <div class="flex flex-col gap-4">
      <Message severity="info" size="small" data-testid="candado">
        La IA sugiere; tú decides. Nada se guarda hasta que aceptes una sugerencia y expliques por qué, y lo que
        aceptes queda marcado como «IA» en los asuntos clave.
      </Message>
      <UsoConsultasIa v-if="!error && resultado" :uso="uso" />
      <ConfirmarConsultaIa
        v-if="!consultando && (confirmando || (!resultado && !error))"
        tarea="proponer los asuntos clave de esta auditoría"
        :uso="uso"
        :agotadas="agotadas"
        :nueva="confirmando && !!resultado"
        @consultar="consultar"
        @cancelar="confirmando = false"
      />

      <EsperaIa
        v-if="consultando"
        tarea="Buscando los asuntos que más atención van a pedir en esta auditoría."
        :segundos="segundos"
        estimado="entre uno y dos minutos"
        data-testid="consultando"
      />

      <template v-else-if="error && !resultado">
        <Message severity="error" data-testid="error-consulta">
          {{ error }}
          <span class="block mt-1">Puedes seguir escribiendo los asuntos clave a mano.</span>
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
        <p v-if="consulta.obtenidaEn" class="text-xs texto-secundario -mb-2" data-testid="hora-consulta">
          Si cambió algo del proyecto desde esta consulta ({{ formatearHora(consulta.obtenidaEn) }}), vuelve a consultar.
        </p>

        <p
          v-if="!resultado.sugerencias.length"
          class="text-sm text-surface-700 dark:text-surface-300"
          data-testid="sin-sugerencias"
        >
          La IA no encontró asuntos clave nuevos para sugerir.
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
              <p class="font-semibold text-surface-900 dark:text-surface-0">{{ item.sugerencia.titulo }}</p>
            </div>

            <dl class="flex flex-col gap-1.5 text-sm">
              <div v-for="campo in CAMPOS_ASUNTO" :key="campo.clave" :data-testid="`sugerido-${campo.clave}`">
                <dt class="text-xs font-semibold uppercase tracking-wide texto-secundario">
                  <i :class="campo.icono" class="text-[0.7rem] mr-1" aria-hidden="true" />{{ campo.etiqueta }}
                </dt>
                <dd v-if="item.sugerencia[campo.clave]" class="text-surface-800 dark:text-surface-100">
                  {{ item.sugerencia[campo.clave] }}
                </dd>
                <dd v-else class="texto-secundario italic">Sin escribir: complétalo al editar</dd>
              </div>
            </dl>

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
              :id-campo="`justificacion-asunto-${item.clave}`"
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
