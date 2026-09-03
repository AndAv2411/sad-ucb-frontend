<script setup lang="ts">
import { RouterView } from 'vue-router'
</script>

<template>
  <div class="min-h-full flex items-center justify-center bg-surface-100 dark:bg-surface-950 p-4">
    <div class="w-full max-w-md">
      <div class="mb-6 text-center">
        <h1 class="text-2xl font-bold text-surface-900 dark:text-surface-0">SAD-UCB</h1>
        <p class="text-sm text-surface-500">Sistema de Auditoría Digital · UCB</p>
      </div>
      <RouterView />
    </div>
  </div>
</template>
