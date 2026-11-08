<script setup lang="ts">
import { ref, watch } from 'vue'
import Button from 'primevue/button'
import Dialog from 'primevue/dialog'
import Message from 'primevue/message'
import RadioButton from 'primevue/radiobutton'
import Textarea from 'primevue/textarea'
import type { Miembro } from '@/api/proyectos'
import { useDeclararIndependencia } from '@/composables/useProyectos'
import { mensajeError } from '@/lib/errores'
import { toastExito } from '@/lib/toast'
import { MAX_TEXTO_LARGO, maximo } from '@/schemas/limites'

/**
 * La declaración de independencia de quien mira (backend V71; NIA 220; lote 2 de la revisión de AuditBrain): la
 * declara sin situaciones o informa una, que entonces es obligatorio describir. Se puede volver a declarar; queda la
 * última. No condiciona ninguna firma.
 */
const props = defineProps<{ proyectoId: number; razonSocial?: string | null; actual?: Miembro | null }>()
const visible = defineModel<boolean>('visible', { required: true })

const declarar = useDeclararIndependencia(() => props.proyectoId)
const conSituacion = ref<'no' | 'si'>('no')
const situacion = ref('')
const error = ref('')
const errorServidor = ref('')

watch(visible, (v) => {
  if (!v) return
  conSituacion.value = props.actual?.independenciaConSituacion ? 'si' : 'no'
  situacion.value = props.actual?.independenciaSituacion ?? ''
  error.value = ''
  errorServidor.value = ''
})

async function confirmar() {
  error.value = ''
  errorServidor.value = ''
  const texto = situacion.value.trim()
  if (conSituacion.value === 'si' && !texto) {
    error.value = 'Describe la situación que podría afectar tu independencia.'
    return
  }
  if (texto.length > MAX_TEXTO_LARGO) {
    error.value = maximo(MAX_TEXTO_LARGO)
    return
  }
  try {
    await declarar.mutateAsync({
      conSituacion: conSituacion.value === 'si',
      situacion: conSituacion.value === 'si' ? texto : null,
    })
    visible.value = false
    toastExito('Se registró tu declaración de independencia.', 'Independencia')
  } catch (e) {
    errorServidor.value = mensajeError(e)
  }
}
</script>

<template>
  <Dialog v-model:visible="visible" modal header="Declaración de independencia" class="w-[min(34rem,94vw)]">
    <form class="flex flex-col gap-4 pt-1" @submit.prevent="confirmar">
      <Message v-if="errorServidor" severity="error" size="small">{{ errorServidor }}</Message>
      <p class="text-sm">
        Como miembro del equipo de este encargo, declaro mi independencia respecto de
        <strong>{{ razonSocial || 'la entidad auditada' }}</strong>: no tengo relaciones, intereses ni otras
        situaciones que la afecten.
      </p>

      <fieldset class="flex flex-col gap-2">
        <legend class="sr-only">Tu declaración</legend>
        <div class="flex items-center gap-2">
          <RadioButton v-model="conSituacion" input-id="independencia-no" value="no" name="independencia" />
          <label for="independencia-no" class="text-sm">Lo declaro: no tengo situaciones que informar</label>
        </div>
        <div class="flex items-center gap-2">
          <RadioButton v-model="conSituacion" input-id="independencia-si" value="si" name="independencia" />
          <label for="independencia-si" class="text-sm">Tengo una situación que informar</label>
        </div>
      </fieldset>

      <div v-if="conSituacion === 'si'" class="flex flex-col gap-1.5">
        <label for="independencia-situacion" class="etiqueta-campo">Situación</label>
        <Textarea
          id="independencia-situacion"
          v-model="situacion"
          rows="3"
          auto-resize
          fluid
          :invalid="!!error"
        />
        <small class="text-xs texto-secundario">
          Qué relación o interés tienes con la entidad; la verán la dirección del proyecto y el administrador.
        </small>
      </div>
      <Message v-if="error" severity="error" size="small" variant="simple" data-testid="error-independencia">
        {{ error }}
      </Message>

      <div class="flex justify-end gap-2 pt-1">
        <Button type="button" label="Cancelar" text :disabled="declarar.isPending.value" @click="visible = false" />
        <Button
          type="submit"
          label="Confirmar declaración"
          icon="pi pi-shield"
          :loading="declarar.isPending.value"
          data-testid="confirmar-independencia"
        />
      </div>
    </form>
  </Dialog>
</template>
