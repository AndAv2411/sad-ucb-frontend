<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { useConfirm } from 'primevue/useconfirm'
import Card from 'primevue/card'
import Steps from 'primevue/steps'
import MuestreoPoblacion from '@/components/fase/MuestreoPoblacion.vue'
import MuestreoConfiguracion from '@/components/fase/MuestreoConfiguracion.vue'
import MuestreoResultado from '@/components/fase/MuestreoResultado.vue'
import { useConfiguracionMuestreo } from '@/composables/useMuestreo'
import { usarRegistroFormularios } from '@/composables/useCambiosSinGuardar'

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
 *
 * **Cambiar de paso con cambios sin guardar avisa antes.** Los tres pasos se
 * montan con `v-if`, así que ir a "Población" desmonta el formulario de
 * configuración y se pierde lo escrito. El aviso de `FaseView` no cubre este
 * caso —no se sale de la página— y hasta el 2026-09-21 se descartaba en
 * silencio. Se usa el mismo texto y la misma convención que ese aviso, incluida
 * la de que cerrar con Escape cuenta como quedarse.
 */
const props = defineProps<{ faseId: number; bloqueado?: boolean; proyectoId?: number }>()

const configuracion = useConfiguracionMuestreo(() => props.faseId)

const PASOS = [{ label: 'Población' }, { label: 'Configuración' }, { label: 'Resultado' }]

const confirm = useConfirm()
const registro = usarRegistroFormularios()

/**
 * El paso real. `paso` (abajo) es la puerta por la que pasa el stepper, que
 * puede rechazar el cambio; los saltos que decide el propio panel —el
 * posicionamiento inicial y el salto al resultado tras ejecutar— escriben acá
 * directamente, porque no hay nada que preguntar.
 */
const pasoActual = ref(0)

/**
 * Remonta el stepper cuando un cambio de paso **no** se hace (2026-09-22).
 *
 * `Steps` de PrimeVue guarda su propio paso activo y lo cambia apenas se pulsa,
 * antes de que el panel decida. Si el cambio se cancelaba, el stepper quedaba
 * marcando el paso pedido mientras la pantalla seguía en el anterior, y volver a
 * pulsarlo no hacía nada: para el componente ya estaba ahí. Así quedaba
 * atascado quien intentaba volver del paso 2 al 1 con el valor monetario
 * precargado. Remontarlo lo resincroniza con `pasoActual`.
 */
const versionPasos = ref(0)

const paso = computed({
  get: () => pasoActual.value,
  set: (nuevo) => void intentarCambiarDePaso(nuevo),
})

async function intentarCambiarDePaso(nuevo: number) {
  if (nuevo === pasoActual.value) return
  if (registro?.hayCambios()) {
    const decision = await confirmarCambioDePaso()
    if (decision === 'quedarse') return quedarse()
    // Si no se pudo guardar, el motivo ya está a la vista en el formulario: no se cambia de paso.
    if (decision === 'guardar' && (await registro.guardarPendientes()) === 'fallo') return quedarse()
  }
  pasoActual.value = nuevo
}

function quedarse() {
  versionPasos.value++
}

type DecisionCambioDePaso = 'guardar' | 'descartar' | 'quedarse'

/**
 * Tres salidas (2026-09-22). Antes eran dos —seguir editando o perder lo
 * escrito— y la útil faltaba: guardar e irse. Es además la que conviene cuando
 * lo "pendiente" es solo el valor monetario que la pantalla precargó.
 *
 * PrimeVue llama a `accept`/`reject` antes de cerrar, así que `onHide` (la X o
 * Escape) solo gana si no se pulsó ningún botón: cerrar cuenta como quedarse.
 */
function confirmarCambioDePaso(): Promise<DecisionCambioDePaso> {
  return new Promise((resolver) => {
    confirm.require({
      header: 'Cambios sin guardar',
      message:
        'Hay cambios sin guardar en este paso. Puedes guardarlos antes de cambiar, o cambiar de paso y descartarlos.',
      icon: 'pi pi-exclamation-triangle',
      acceptProps: { label: 'Guardar y cambiar' },
      rejectProps: { label: 'Descartar y cambiar', severity: 'danger', outlined: true },
      accept: () => resolver('guardar'),
      reject: () => resolver('descartar'),
      onHide: () => resolver('quedarse'),
    })
  })
}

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
    if (d.tamanoMuestra != null) pasoActual.value = 2
    else if ((d.totalRegistrosPoblacion ?? 0) > 0) pasoActual.value = 1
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
          :key="versionPasos"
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
          @ejecutado="pasoActual = 2"
        />

        <MuestreoResultado v-else :fase-id="faseId" :bloqueado="bloqueado" />
      </div>
    </template>
  </Card>
</template>
