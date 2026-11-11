<script setup lang="ts">
import { computed, reactive, ref, watch } from 'vue'
import Card from 'primevue/card'
import Button from 'primevue/button'
import SelectButton from 'primevue/selectbutton'
import Textarea from 'primevue/textarea'
import Tag from 'primevue/tag'
import AvisoConflicto from '@/components/fase/AvisoConflicto.vue'
import ErrorDeCarga from '@/components/ErrorDeCarga.vue'
import EsqueletoFormulario from '@/components/esqueleto/EsqueletoFormulario.vue'
import { useEvaluacionFraude, useGuardarEvaluacionFraude } from '@/composables/useFraude'
import { useCrearRiesgo, useRiesgos } from '@/composables/useRiesgos'
import { useCambiosSinGuardar } from '@/composables/useCambiosSinGuardar'
import {
  DESCRIPCION_GRUPO,
  OPCIONES_RESPUESTA_FACTOR,
  porGrupo,
  resumenFraude,
  riesgoDesdeFactor,
  yaEnLaMatriz,
} from '@/lib/fraude'
import { esConflictoDeEdicion, mostrarError } from '@/lib/errores'
import { toastExito } from '@/lib/toast'
import type { FactorFraude, RespuestaFactor } from '@/api/fraude'

/**
 * Factores de riesgo de fraude de la NIA 240 en la 4.3 (V72, 2026-11-11; propuesta aprobada por el Dr. Mendoza, sin
 * cambios). Para cada factor del catálogo, si está presente en la entidad (Sí, No o No aplica) y una observación; al
 * final, la conclusión. Un factor presente se puede registrar como riesgo en la matriz, sin valorar: se valora allí.
 * Guardar cuenta como edición de la sub-fase y, desde «Revisado», queda solo para leer.
 */
const props = defineProps<{ faseId: number; bloqueado?: boolean }>()

const query = useEvaluacionFraude(() => props.faseId)
const guardar = useGuardarEvaluacionFraude(() => props.faseId)
const riesgos = useRiesgos(() => props.faseId)
const crearRiesgo = useCrearRiesgo(() => props.faseId)

const soloLectura = computed(() => props.bloqueado === true)
const versionCargada = ref<string | null>(null)
const conflicto = ref(false)

const form = reactive({
  respuestas: {} as Record<string, { respuesta: RespuestaFactor | null; observacion: string }>,
  conclusion: '',
})

const { marcarGuardado } = useCambiosSinGuardar(form, () => guardarFormulario({ silencioso: true }))

watch(
  () => query.data.value,
  (d) => {
    if (!d) return
    versionCargada.value = d.version
    form.respuestas = Object.fromEntries(
      d.factores.map((f) => [f.codigo, { respuesta: f.respuesta, observacion: f.observacion ?? '' }]),
    )
    form.conclusion = d.conclusion ?? ''
    marcarGuardado()
  },
  { immediate: true },
)

const grupos = computed(() => porGrupo(query.data.value?.factores ?? []))
const resumen = computed(() => resumenFraude(Object.values(form.respuestas)))

async function guardarFormulario({ silencioso = false } = {}): Promise<boolean> {
  conflicto.value = false
  try {
    const guardada = await guardar.mutateAsync({
      respuestas: Object.entries(form.respuestas).map(([codigo, r]) => ({
        codigo,
        respuesta: r.respuesta,
        observacion: r.observacion.trim() || null,
      })),
      conclusion: form.conclusion.trim() || null,
      version: versionCargada.value,
    })
    versionCargada.value = guardada.version
    marcarGuardado()
    if (!silencioso) toastExito('Se guardaron los factores de riesgo de fraude.', 'Guardado')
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

function enLaMatriz(factor: FactorFraude) {
  return yaEnLaMatriz(factor, riesgos.data.value ?? [])
}

/** El código del factor que se está registrando, para mostrar la carga solo en su botón. */
const registrando = ref<string | null>(null)

async function registrarComoRiesgo(factor: FactorFraude) {
  registrando.value = factor.codigo
  try {
    await crearRiesgo.mutateAsync(
      riesgoDesdeFactor({ texto: factor.texto, observacion: form.respuestas[factor.codigo]?.observacion ?? null }),
    )
    toastExito('Se agregó a la matriz de riesgos: valóralo allí.', 'Riesgo registrado')
  } catch (e) {
    mostrarError(e)
  } finally {
    registrando.value = null
  }
}
</script>

<template>
  <Card data-testid="factores-fraude">
    <template #title>
      <div class="flex flex-wrap items-baseline justify-between gap-2">
        <span><i class="titulo-icono pi pi-exclamation-triangle" aria-hidden="true" />Factores de riesgo de fraude (NIA 240)</span>
        <span v-if="query.data.value" class="text-xs font-normal texto-secundario" data-testid="resumen-fraude">
          {{ resumen.respondidos }} de {{ resumen.total }} respondidos · {{ resumen.presentes }}
          {{ resumen.presentes === 1 ? 'presente' : 'presentes' }}
        </span>
      </div>
    </template>
    <template #content>
      <EsqueletoFormulario v-if="query.isPending.value" :campos="3" />

      <ErrorDeCarga
        v-else-if="query.isError.value"
        :consulta="query"
        mensaje="No se pudieron cargar los factores de riesgo de fraude."
      />

      <form v-else class="flex flex-col gap-5" @submit.prevent="guardarFormulario()">
        <Transition name="aparecer">
          <AvisoConflicto v-if="conflicto" :cargando="query.isFetching.value" @recargar="recargar" />
        </Transition>

        <p class="text-sm texto-secundario">
          Indica si cada factor está presente en la entidad auditada; los presentes pueden pasar a la matriz como
          riesgo.
        </p>

        <section v-for="g in grupos" :key="g.grupo" class="flex flex-col gap-2" :data-testid="`grupo-${g.grupo}`">
          <h3 class="text-base font-semibold">{{ g.nombre }}</h3>
          <p class="text-sm texto-secundario">{{ DESCRIPCION_GRUPO[g.grupo] }}</p>
          <ul class="flex flex-col divide-y divide-surface-200 dark:divide-surface-800">
            <li
              v-for="f in g.factores"
              :key="f.codigo"
              class="flex flex-col gap-2 py-3"
              :data-testid="`factor-${f.codigo}`"
            >
              <p :id="`texto-factor-${f.codigo}`" class="text-sm">{{ f.texto }}</p>
              <div v-if="form.respuestas[f.codigo]" class="flex flex-wrap items-center gap-2">
                <SelectButton
                  v-model="form.respuestas[f.codigo]!.respuesta"
                  :options="OPCIONES_RESPUESTA_FACTOR"
                  option-label="etiqueta"
                  option-value="valor"
                  :disabled="soloLectura"
                  :aria-labelledby="`texto-factor-${f.codigo}`"
                  size="small"
                />
                <Tag
                  v-if="form.respuestas[f.codigo]!.respuesta === 'SI' && enLaMatriz(f)"
                  value="En la matriz"
                  severity="success"
                  icon="pi pi-check"
                />
                <Button
                  v-else-if="form.respuestas[f.codigo]!.respuesta === 'SI' && !soloLectura"
                  label="Registrar como riesgo"
                  icon="pi pi-plus"
                  size="small"
                  outlined
                  :loading="registrando === f.codigo"
                  :disabled="registrando !== null"
                  :data-testid="`registrar-${f.codigo}`"
                  @click="registrarComoRiesgo(f)"
                />
              </div>
              <!-- La observación, una vez respondido el factor (o si ya tenía texto): sin responder, una fila por factor. -->
              <Textarea
                v-if="
                  form.respuestas[f.codigo] &&
                  (form.respuestas[f.codigo]!.respuesta !== null || form.respuestas[f.codigo]!.observacion !== '')
                "
                :id="`observacion-factor-${f.codigo}`"
                v-model="form.respuestas[f.codigo]!.observacion"
                :aria-label="`Observación sobre el factor: ${f.texto}`"
                rows="1"
                auto-resize
                fluid
                placeholder="Observación (opcional)"
                :disabled="soloLectura"
              />
            </li>
          </ul>
        </section>

        <div class="flex flex-col gap-1.5">
          <label for="fraudeConclusion" class="etiqueta-campo">Conclusión sobre el riesgo de fraude</label>
          <Textarea
            id="fraudeConclusion"
            v-model="form.conclusion"
            rows="3"
            auto-resize
            fluid
            :disabled="soloLectura"
          />
          <small class="text-xs texto-secundario">Resume si los factores presentes indican un riesgo de fraude y cómo se responderá.</small>
        </div>

        <div v-if="!soloLectura" class="flex justify-end">
          <Button type="submit" label="Guardar" icon="pi pi-save" :loading="guardar.isPending.value" />
        </div>
      </form>
    </template>
  </Card>
</template>
