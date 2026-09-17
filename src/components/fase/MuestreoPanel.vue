<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import Card from 'primevue/card'
import Steps from 'primevue/steps'
import MuestreoPoblacion from '@/components/fase/MuestreoPoblacion.vue'
import MuestreoConfiguracion from '@/components/fase/MuestreoConfiguracion.vue'
import MuestreoResultado from '@/components/fase/MuestreoResultado.vue'
import { useConfiguracionMuestreo } from '@/composables/useMuestreo'

/**
 * Sub-fase 4.2 — Muestreo de auditoría (Figuras 31-33).
 *
 * Tres pasos encadenados: **población → configuración → resultado**.
 *
 * El stepper es **navegable en cualquier orden**, no un asistente que bloquea.
 * El auditor vuelve constantemente a la población para revisar un saldo o
 * cambiar una partida específica, y cada paso avisa por su cuenta de lo que le
 * falta ("primero hay que cargar la población", "todavía no se ejecutó"). Un
 * flujo lineal obligaría a rehacer pasos ya hechos para volver atrás.
 *
 * Al ejecutar el muestreo se salta al resultado: es lo que la persona quiere
 * ver en ese momento.
 */
const props = defineProps<{ faseId: number; bloqueado?: boolean; proyectoId?: number }>()

const configuracion = useConfiguracionMuestreo(() => props.faseId)

const PASOS = [{ label: 'Población' }, { label: 'Configuración' }, { label: 'Resultado' }]

const paso = ref(0)

/**
 * Al abrir, se arranca en el paso donde está el trabajo: si ya hay muestra, en
 * el resultado; si hay población pero no muestra, en la configuración.
 */
const yaPosicionado = ref(false)
watch(
  () => configuracion.data.value,
  (d) => {
    if (!d || yaPosicionado.value) return
    yaPosicionado.value = true
    if (d.tamanoMuestra != null) paso.value = 2
    else if ((d.totalRegistrosPoblacion ?? 0) > 0) paso.value = 1
  },
  { immediate: true },
)

const titulo = computed(() => `Muestreo de auditoría · ${PASOS[paso.value]!.label}`)
</script>

<template>
  <Card>
    <template #title>{{ titulo }}</template>
    <template #content>
      <div class="flex flex-col gap-5 mt-1">
        <Steps
          v-model:activeStep="paso"
          :model="PASOS"
          :readonly="false"
          class="text-sm"
          aria-label="Pasos del muestreo"
        />

        <MuestreoPoblacion v-if="paso === 0" :fase-id="faseId" :bloqueado="bloqueado" />

        <MuestreoConfiguracion
          v-else-if="paso === 1"
          :fase-id="faseId"
          :proyecto-id="proyectoId"
          :bloqueado="bloqueado"
          @ejecutado="paso = 2"
        />

        <MuestreoResultado v-else :fase-id="faseId" :bloqueado="bloqueado" />
      </div>
    </template>
  </Card>
</template>
