<script setup lang="ts">
import Button from 'primevue/button'
import { useRouter } from 'vue-router'
import MarcaSad from '@/components/MarcaSad.vue'

const router = useRouter()
</script>

<template>
  <!-- Va sin layout (la ruta comodín), así que trae su propio fondo y la marca (2026-10-02). -->
  <div class="fondo-app min-h-full flex flex-col items-center justify-center gap-3 p-8 text-center">
    <MarcaSad solida class="size-14" />
    <p class="mt-3 text-7xl font-extrabold tracking-tight text-primary-800 dark:text-primary-200">404</p>
    <h1 class="text-xl font-bold text-surface-900 dark:text-surface-0">Esta página no existe</h1>
    <p class="max-w-sm texto-secundario">
      Puede que el enlace esté mal escrito o que la página ya no esté. Desde el panel se llega a todo.
    </p>
    <Button
      label="Volver al panel"
      icon="pi pi-home"
      class="mt-2"
      @click="router.push({ name: 'dashboard' })"
    />
  </div>
</template>
