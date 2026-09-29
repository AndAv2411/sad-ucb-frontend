<script setup lang="ts">
import { computed, ref } from 'vue'
import Textarea from 'primevue/textarea'
import Button from 'primevue/button'
import { MAXIMO_JUSTIFICACION, MINIMO_JUSTIFICACION, justificacionValida } from '@/lib/ia'

/**
 * El paso que convierte "aceptar una sugerencia de la IA" en un juicio escrito (pedido del usuario, 2026-09-28).
 *
 * Aparece dentro de la tarjeta de la sugerencia al apretar «Aceptar», y el botón de confirmar no se habilita hasta
 * que la justificación dice algo. Lo que se escriba queda guardado con el riesgo o el procedimiento, y el docente lo
 * lee en la tabla.
 */
const props = defineProps<{ idCampo: string; cargando?: boolean }>()
const emit = defineEmits<{ confirmar: [justificacion: string]; cancelar: [] }>()

const texto = ref('')
const valida = computed(() => justificacionValida(texto.value))
const faltan = computed(() => Math.max(0, MINIMO_JUSTIFICACION - texto.value.trim().length))

function confirmar() {
  if (valida.value && !props.cargando) emit('confirmar', texto.value.trim())
}
</script>

<template>
  <div
    class="flex flex-col gap-1.5 rounded-md border border-primary-200 dark:border-primary-800 bg-primary-50/60 dark:bg-primary-950/40 p-3"
    data-testid="justificar"
  >
    <label :for="idCampo" class="text-sm font-medium text-surface-900 dark:text-surface-100">
      ¿Por qué aceptas esta sugerencia?
    </label>
    <Textarea
      :id="idCampo"
      v-model="texto"
      rows="2"
      auto-resize
      fluid
      :maxlength="MAXIMO_JUSTIFICACION"
      placeholder="Por ejemplo: el cuestionario de ventas confirma que no se concilian los saldos."
      data-testid="campo-justificacion"
      @keydown.ctrl.enter="confirmar"
    />
    <p class="text-xs text-surface-600 dark:text-surface-400" aria-live="polite">
      <template v-if="faltan">Faltan {{ faltan }} caracteres.</template>
      <template v-else>La justificación queda guardada y la ve quien revise la sub-fase.</template>
    </p>
    <div class="flex justify-end gap-2">
      <Button
        label="Cancelar"
        size="small"
        text
        severity="secondary"
        :disabled="cargando"
        @click="emit('cancelar')"
      />
      <Button
        label="Confirmar y agregar"
        icon="pi pi-check"
        size="small"
        :disabled="!valida"
        :loading="cargando"
        data-testid="confirmar-aceptacion"
        @click="confirmar"
      />
    </div>
  </div>
</template>
