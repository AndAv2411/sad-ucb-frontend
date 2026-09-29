<script setup lang="ts">
import { computed, onBeforeUnmount, ref, watch } from 'vue'
import Dialog from 'primevue/dialog'
import Button from 'primevue/button'
import Tag from 'primevue/tag'
import Message from 'primevue/message'
import ProgressBar from 'primevue/progressbar'
import JustificarAceptacion from '@/components/fase/JustificarAceptacion.vue'
import { useCrearProcedimiento, useSugerirProcedimientos } from '@/composables/useProgramaAuditoria'
import { mensajeError } from '@/lib/errores'
import { toastExito } from '@/lib/toast'
import {
  ETIQUETA_ASERCION,
  type SugerenciaProcedimiento,
  type SugerenciasProcedimiento,
} from '@/api/programa'

/**
 * Sugerencias de procedimientos con IA (sub-fase 5.1): el punto 2 del **candado pedagógico**.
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

const sugerir = useSugerirProcedimientos(() => props.faseId)
const crear = useCrearProcedimiento(() => props.faseId)

type Decision = 'pendiente' | 'aceptada' | 'descartada'
interface Item {
  clave: number
  sugerencia: SugerenciaProcedimiento
  decision: Decision
}

const resultado = ref<SugerenciasProcedimiento | null>(null)
const items = ref<Item[]>([])
const error = ref('')
const aceptando = ref<number | null>(null)
const justificando = ref<number | null>(null)

const pendientes = computed(() => items.value.filter((i) => i.decision === 'pendiente'))
const aceptadas = computed(() => items.value.filter((i) => i.decision === 'aceptada').length)
const descartadas = computed(() => items.value.filter((i) => i.decision === 'descartada').length)

const segundos = ref(0)
let reloj: ReturnType<typeof setInterval> | undefined

function pararReloj() {
  if (reloj) clearInterval(reloj)
  reloj = undefined
}

async function consultar() {
  error.value = ''
  segundos.value = 0
  justificando.value = null
  pararReloj()
  reloj = setInterval(() => segundos.value++, 1000)
  try {
    const r = await sugerir.mutateAsync()
    resultado.value = r
    items.value = r.sugerencias.map((sugerencia, clave) => ({ clave, sugerencia, decision: 'pendiente' }))
  } catch (e) {
    error.value = mensajeError(e)
  } finally {
    pararReloj()
  }
}

watch(visible, (v) => {
  if (v && !resultado.value && !sugerir.isPending.value) consultar()
})

onBeforeUnmount(pararReloj)

function decidir(clave: number, decision: Decision) {
  const item = items.value.find((i) => i.clave === clave)
  if (item) item.decision = decision
}

async function aceptar(item: Item, justificacion: string) {
  aceptando.value = item.clave
  error.value = ''
  const s = item.sugerencia
  try {
    await crear.mutateAsync({
      procedimiento: s.procedimiento,
      riesgoId: s.riesgoId,
      cicloId: null,
      asercion: s.asercion,
      responsableId: null,
      referenciaPapelTrabajo: null,
      referenciaNia: s.referenciaNia,
      sugeridoPorIa: true,
      justificacionAceptacion: justificacion,
    })
    justificando.value = null
    decidir(item.clave, 'aceptada')
    toastExito('Se agregó al programa con la marca «IA».', 'Sugerencia aceptada')
  } catch (e) {
    error.value = mensajeError(e)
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

      <div v-if="sugerir.isPending.value" class="flex flex-col gap-2 py-4" data-testid="consultando">
        <ProgressBar mode="indeterminate" style="height: 4px" />
        <p class="text-sm text-surface-700 dark:text-surface-300">
          Buscando en las NIA cómo responder a los riesgos de la matriz…
          <span class="tabular-nums">{{ segundos }} s</span>
        </p>
        <p class="text-xs text-surface-600 dark:text-surface-400">
          El modelo corre en este equipo y suele tardar entre uno y dos minutos. Puedes cerrar esta
          ventana: la consulta sigue y el resultado te espera al volver.
        </p>
      </div>

      <template v-else-if="error && !resultado">
        <Message severity="error" data-testid="error-consulta">
          {{ error }}
          <span class="block mt-1">Puedes seguir armando el programa a mano.</span>
        </Message>
        <div>
          <Button label="Reintentar" icon="pi pi-refresh" size="small" outlined @click="consultar" />
        </div>
      </template>

      <template v-else-if="resultado">
        <Message v-if="error" severity="error" size="small">{{ error }}</Message>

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
            <p class="text-xs text-surface-600 dark:text-surface-400" data-testid="para-riesgo">
              <i class="pi pi-exclamation-triangle text-[0.7rem] mr-1" />Responde a:
              <span class="font-medium">{{ item.sugerencia.riesgoDescripcion }}</span>
            </p>
            <div class="flex items-start gap-2">
              <Tag value="IA" severity="info" class="text-xs shrink-0 mt-0.5" />
              <p class="font-medium text-surface-900 dark:text-surface-0">
                {{ item.sugerencia.procedimiento }}
              </p>
            </div>

            <div class="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-surface-600 dark:text-surface-400">
              <span v-if="item.sugerencia.asercion">
                Aserción: {{ ETIQUETA_ASERCION[item.sugerencia.asercion] }}
              </span>
              <span v-else>Sin aserción: elígela al editar</span>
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

        <p
          v-if="aceptadas || descartadas"
          class="text-xs text-surface-600 dark:text-surface-400"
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

        <details class="text-xs text-surface-600 dark:text-surface-400" data-testid="contexto">
          <summary class="cursor-pointer font-medium">Qué consultó la IA</summary>
          <ul class="mt-1 flex flex-col gap-0.5 pl-1">
            <li>
              Riesgos de 4.3:
              {{ resultado.riesgosConsultados.map((r) => r.descripcion).join(' · ') }}, con su
              detección aceptada y su estrategia de control.
            </li>
            <li v-for="fuente in resultado.fuentesConsultadas" :key="fuente" data-testid="fuente">
              {{ fuente }}.
            </li>
            <li v-if="resultado.normasConsultadas.length">
              Normas de la base de conocimientos: {{ resultado.normasConsultadas.join(', ') }}.
            </li>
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
        v-if="resultado && !sugerir.isPending.value"
        label="Volver a consultar"
        icon="pi pi-refresh"
        size="small"
        text
        severity="secondary"
        data-testid="reconsultar"
        @click="consultar"
      />
      <Button label="Cerrar" size="small" text @click="visible = false" />
    </template>
  </Dialog>
</template>
