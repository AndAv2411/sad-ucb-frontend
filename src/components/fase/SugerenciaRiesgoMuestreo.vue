<script setup lang="ts">
import { computed } from 'vue'
import { RouterLink } from 'vue-router'
import Button from 'primevue/button'
import Message from 'primevue/message'
import { useIndiceFases } from '@/composables/useFases'
import { useRiesgos } from '@/composables/useRiesgos'
import { fasePorCodigo } from '@/lib/fases'
import { resumenIncorreccionMaterial } from '@/lib/riesgo'
import { ETIQUETA_NIVEL_RIESGO, type NivelRiesgo } from '@/types/domain'

/**
 * El riesgo de incorrección material que sale de la matriz de riesgos (4.3), ofrecido al
 * cuestionario de muestreo (4.2), donde hasta ahora se elegía a mano y sin relación con nada.
 *
 * **Sugiere, no decide**: emite el nivel y el formulario lo escribe en su campo, que el usuario
 * todavía tiene que guardar. Mismo criterio que rige para la IA en todo el sistema.
 *
 * Va en un componente aparte y no dentro del formulario a propósito: así el formulario no gana
 * consultas propias y sus tests, que lo montan con `faseId` suelto, siguen funcionando.
 */
const props = defineProps<{
  proyectoId: number
  /** Lo que hay elegido hoy en el cuestionario, para no ofrecer lo que ya está puesto. */
  valorActual: NivelRiesgo | null
  bloqueado?: boolean
}>()

const emit = defineEmits<{ aplicar: [NivelRiesgo] }>()

const indice = useIndiceFases(() => props.proyectoId)
const fase43 = computed(() => fasePorCodigo(indice.data.value, '4.3'))
// `useRiesgos` ya ignora un id inválido, así que el 0 mientras carga el índice es inofensivo.
const riesgos = useRiesgos(() => fase43.value?.id ?? 0)

const resumen = computed(() => resumenIncorreccionMaterial(riesgos.data.value ?? []))

const desglose = computed(() => {
  const { conteo } = resumen.value
  return (['ALTO', 'MODERADO', 'BAJO'] as NivelRiesgo[])
    .filter((n) => conteo[n] > 0)
    .map((n) => `${conteo[n]} ${ETIQUETA_NIVEL_RIESGO[n].toLowerCase()}`)
    .join(' · ')
})
</script>

<template>
  <Message
    v-if="!riesgos.isPending.value"
    severity="secondary"
    :closable="false"
    size="small"
    class="mt-1"
  >
    <template v-if="resumen.sugerido">
      <span>
        En la 4.3 hay {{ resumen.valorados }}
        {{ resumen.valorados === 1 ? 'riesgo valorado' : 'riesgos valorados' }} ({{ desglose }}). El
        nivel más alto es
        <strong>{{ ETIQUETA_NIVEL_RIESGO[resumen.sugerido] }}</strong
        >, y es el que conviene usar acá: un solo riesgo alto ya exige más alcance.
      </span>
      <span v-if="resumen.sinValorar" class="block mt-1 text-xs">
        Quedan {{ resumen.sinValorar }} sin valorar, así que la sugerencia puede cambiar.
      </span>
      <Button
        v-if="!bloqueado && valorActual !== resumen.sugerido"
        :label="`Usar «${ETIQUETA_NIVEL_RIESGO[resumen.sugerido]}»`"
        text
        size="small"
        class="mt-1"
        @click="emit('aplicar', resumen.sugerido)"
      />
      <span v-else-if="valorActual === resumen.sugerido" class="block mt-1 text-xs">
        Coincide con lo valorado en la 4.3.
      </span>
    </template>

    <template v-else>
      Todavía no hay riesgos valorados en la 4.3.
      <RouterLink
        v-if="fase43"
        :to="{ name: 'fase', params: { id: proyectoId, faseId: fase43.id } }"
        class="text-primary-600 dark:text-primary-400 hover:underline"
      >
        Valóralos ahí
      </RouterLink>
      y el sistema podrá sugerirte este nivel.
    </template>
  </Message>
</template>
