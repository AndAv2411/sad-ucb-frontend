<script setup lang="ts">
import Button from 'primevue/button'
import Tag from 'primevue/tag'
import { useMisInvitaciones, useResponderInvitacionConAviso } from '@/composables/useInvitaciones'
import { ETIQUETA_ROL_PROYECTO } from '@/types/domain'

/**
 * Invitaciones pendientes del usuario, con Aceptar / Rechazar.
 *
 * Va aparte de `GET /notificaciones` a propósito: la notificación de "te
 * invitaron" es solo texto, sin id de invitación (GUIA_FRONTEND.md §3, nota de
 * la Figura 15). Desde la notificación también se puede responder, pero eso
 * pasa por deducir a qué invitación se refiere (`invitacionDeNotificacion`);
 * esta es la fuente directa. Si no hay nada pendiente, el bloque no se renderiza.
 */
const invitaciones = useMisInvitaciones()
const { responder, respondiendo } = useResponderInvitacionConAviso()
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
          :disabled="respondiendo"
          @click="responder(i, false)"
        />
        <Button
          label="Aceptar"
          icon="pi pi-check"
          size="small"
          :disabled="respondiendo"
          @click="responder(i, true)"
        />
      </div>
    </div>
  </section>
</template>
