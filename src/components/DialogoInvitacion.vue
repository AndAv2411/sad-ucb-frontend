<script setup lang="ts">
import { computed } from 'vue'
import { useRouter } from 'vue-router'
import Button from 'primevue/button'
import Dialog from 'primevue/dialog'
import Tag from 'primevue/tag'
import { useResponderInvitacionConAviso } from '@/composables/useInvitaciones'
import { ETIQUETA_ROL_PROYECTO } from '@/types/domain'
import type { Invitacion } from '@/api/invitaciones'

/**
 * Responder una invitación desde su notificación.
 *
 * "Más tarde" cierra sin tocar nada: la invitación sigue pendiente y
 * también se puede responder desde la tarjeta del panel. Aceptar lleva al
 * proyecto, que es lo que se buscaba al abrir el aviso; rechazar deja donde
 * estabas.
 */
const invitacion = defineModel<Invitacion | null>('invitacion', { required: true })

const router = useRouter()
const { responder, respondiendo } = useResponderInvitacionConAviso()

const visible = computed({
  get: () => invitacion.value !== null,
  set: (v) => {
    if (!v) invitacion.value = null
  },
})

async function onResponder(aceptar: boolean) {
  const inv = invitacion.value
  if (!inv) return
  const ok = await responder(inv, aceptar)
  // Si falló, se cierra igual: el error ya se mostró, y el caso típico es que
  // la invitación ya no esté pendiente, así que dejarla ofrecida no sirve.
  invitacion.value = null
  if (ok && aceptar) router.push({ name: 'proyecto-detalle', params: { id: inv.proyectoId } })
}
</script>

<template>
  <Dialog
    v-model:visible="visible"
    modal
    dismissable-mask
    header="Invitación a un proyecto"
    class="w-[min(28rem,92vw)]"
  >
    <div v-if="invitacion" class="flex flex-col gap-3">
      <p class="text-sm">
        <span class="font-medium">{{ invitacion.invitadoPorNombre }}</span>
        te invitó a unirte a
        <span class="font-medium">{{ invitacion.proyectoNombre }}</span>.
      </p>
      <p class="text-sm text-surface-600 dark:text-surface-300 flex items-center gap-2">
        Rol propuesto:
        <Tag :value="ETIQUETA_ROL_PROYECTO[invitacion.rolPropuesto]" severity="info" class="text-xs" />
      </p>
      <p class="text-xs text-surface-600 dark:text-surface-400">
        Si aceptas, pasas a ser miembro del proyecto con ese rol.
      </p>
    </div>

    <template #footer>
      <!-- "Más tarde" y no "Decidir después": a 375 px el texto largo se partía en dos líneas. -->
      <Button
        label="Más tarde"
        text
        severity="secondary"
        :disabled="respondiendo"
        @click="visible = false"
      />
      <Button
        label="Rechazar"
        severity="secondary"
        outlined
        :disabled="respondiendo"
        @click="onResponder(false)"
      />
      <Button label="Aceptar" icon="pi pi-check" :loading="respondiendo" @click="onResponder(true)" />
    </template>
  </Dialog>
</template>
