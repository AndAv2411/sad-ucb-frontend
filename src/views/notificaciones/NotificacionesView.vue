<script setup lang="ts">
import Button from 'primevue/button'
import PageHeader from '@/components/PageHeader.vue'
import QueryState from '@/components/QueryState.vue'
import { useNotificaciones, useMarcarLeida } from '@/composables/useNotificaciones'
import { formatearFechaHora } from '@/lib/fecha'

const query = useNotificaciones({ size: 50 })
const marcar = useMarcarLeida()
</script>

<template>
  <PageHeader titulo="Notificaciones" />

  <QueryState :query="query" :vacio="(d) => d.content.length === 0">
    <template #empty>
      <p class="text-sm text-surface-500 py-8 text-center">No tienes notificaciones.</p>
    </template>
    <template #default="{ data }">
      <ul class="flex flex-col divide-y divide-surface-200 dark:divide-surface-800">
        <li
          v-for="n in data.content"
          :key="n.id"
          class="flex items-start justify-between gap-4 py-3"
          :class="{ 'opacity-60': n.leido }"
        >
          <div>
            <p class="text-sm" :class="{ 'font-medium': !n.leido }">{{ n.mensaje }}</p>
            <p class="text-xs text-surface-400 mt-0.5">{{ formatearFechaHora(n.creadoEn) }}</p>
          </div>
          <Button
            v-if="!n.leido"
            size="small"
            text
            label="Marcar leída"
            :loading="marcar.isPending.value"
            @click="marcar.mutate(n.id)"
          />
        </li>
      </ul>
    </template>
  </QueryState>
</template>
