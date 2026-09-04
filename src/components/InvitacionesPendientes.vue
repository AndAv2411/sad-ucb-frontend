<script setup lang="ts">
import Button from 'primevue/button'
import Tag from 'primevue/tag'
import { useMisInvitaciones, useResponderInvitacion } from '@/composables/useInvitaciones'
import { mostrarError } from '@/lib/errores'
import { toastExito } from '@/lib/toast'
import { ETIQUETA_ROL_PROYECTO } from '@/types/domain'
import type { Invitacion } from '@/api/invitaciones'

/**
 * Invitaciones pendientes del usuario, con Aceptar / Rechazar.
 *
 * Va aparte de `GET /notificaciones` a propósito: la notificación de "te
 * invitaron" es solo texto, sin id de invitación, así que no se puede accionar
 * desde ahí (GUIA_FRONTEND.md §3, nota de la Figura 15). Esta es la fuente
 * accionable; si no hay nada pendiente, el bloque no se renderiza.
 */
const invitaciones = useMisInvitaciones()
const responder = useResponderInvitacion()

async function onResponder(invitacion: Invitacion, aceptar: boolean) {
  try {
    await responder.mutateAsync({ id: invitacion.id, aceptar })
    toastExito(
      aceptar
        ? `Te uniste a "${invitacion.proyectoNombre}".`
        : `Rechazaste la invitación a "${invitacion.proyectoNombre}".`,
      aceptar ? 'Invitación aceptada' : 'Invitación rechazada',
    )
  } catch (e) {
    mostrarError(e)
  }
}
</script>

<template>
  <section v-if="invitaciones.data.value?.length" class="mb-5 flex flex-col gap-3">
    <div
      v-for="i in invitaciones.data.value"
      :key="i.id"
      class="rounded-lg border border-primary-200 dark:border-primary-800 bg-primary-50 dark:bg-primary-950/40 p-4 flex flex-wrap items-center justify-between gap-3"
    >
      <div class="min-w-0">
        <p class="text-sm">
          <span class="font-medium">{{ i.invitadoPorNombre }}</span>
          te invitó a
          <span class="font-medium">{{ i.proyectoNombre }}</span>
        </p>
        <p class="text-xs text-surface-600 dark:text-surface-300 mt-1 flex items-center gap-2">
          Rol propuesto:
          <Tag :value="ETIQUETA_ROL_PROYECTO[i.rolPropuesto]" severity="info" class="text-xs" />
        </p>
      </div>
      <div class="flex items-center gap-2 shrink-0">
        <Button
          label="Rechazar"
          size="small"
          text
          severity="secondary"
          :disabled="responder.isPending.value"
          @click="onResponder(i, false)"
        />
        <Button
          label="Aceptar"
          icon="pi pi-check"
          size="small"
          :disabled="responder.isPending.value"
          @click="onResponder(i, true)"
        />
      </div>
    </div>
  </section>
</template>
