<script setup lang="ts">
import { RouterView } from 'vue-router'
import Button from 'primevue/button'
import { useTema } from '@/composables/useTema'

const { tema, alternar } = useTema()
</script>

<template>
  <div
    class="min-h-full flex items-center justify-center bg-surface-100 dark:bg-surface-950 p-4 relative"
  >
    <Button
      class="!absolute top-3 right-3"
      text
      rounded
      severity="secondary"
      :aria-label="tema === 'oscuro' ? 'Modo claro' : 'Modo oscuro'"
      @click="alternar"
    >
      <i :class="tema === 'oscuro' ? 'pi pi-sun' : 'pi pi-moon'" />
    </Button>

    <div class="w-full max-w-md">
      <div class="mb-6 text-center">
        <h1 class="text-2xl font-bold text-surface-900 dark:text-surface-0">SAD-UCB</h1>
        <p class="text-sm text-surface-500">Sistema de Auditoría Digital · UCB</p>
      </div>
      <RouterView v-slot="{ Component, route }">
        <Transition name="ruta" mode="out-in">
          <component :is="Component" :key="route.name" />
        </Transition>
      </RouterView>
    </div>
  </div>
</template>
