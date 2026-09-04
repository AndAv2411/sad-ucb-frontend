<script setup lang="ts">
import Button from 'primevue/button'
import { useRouter } from 'vue-router'

const router = useRouter()
</script>

<template>
  <div class="min-h-full flex flex-col items-center justify-center gap-4 p-8 text-center">
    <p class="text-6xl font-bold text-surface-300 dark:text-surface-700">404</p>
    <p class="text-surface-600 dark:text-surface-300">La página que buscas no existe.</p>
    <Button label="Volver al panel" icon="pi pi-home" @click="router.push({ name: 'dashboard' })" />
  </div>
</template>
