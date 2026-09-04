<script setup lang="ts">
import { useRouter } from 'vue-router'
import Button from 'primevue/button'
import OverlayBadge from 'primevue/overlaybadge'
import { useContadorNoLeidas } from '@/composables/useNotificaciones'

const router = useRouter()
const noLeidas = useContadorNoLeidas()
</script>

<template>
  <Button
    text
    rounded
    severity="secondary"
    aria-label="Notificaciones"
    @click="router.push({ name: 'notificaciones' })"
  >
    <OverlayBadge
      v-if="noLeidas > 0"
      :value="noLeidas > 99 ? '99+' : String(noLeidas)"
      severity="danger"
    >
      <i class="pi pi-bell" />
    </OverlayBadge>
    <i v-else class="pi pi-bell" />
  </Button>
</template>
