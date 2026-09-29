<script setup lang="ts">
import { RouterView } from 'vue-router'
import Button from 'primevue/button'
import { useTema } from '@/composables/useTema'

const { tema, alternar } = useTema()
</script>

<template>
  <!--
    Inicio de sesión y registro: la primera impresión del sistema, en azul
    institucional (2026-09-28). La tarjeta del formulario queda en la superficie
    clara u oscura de siempre, así que el contraste de los campos no cambia; lo
    que cambia es el marco. El degradado va del azul 541 de la marca hacia su
    tono más profundo, y en oscuro termina en el fondo marino del resto de la app.
  -->
  <div
    class="min-h-full flex items-center justify-center p-4 relative bg-gradient-to-br from-primary-700 via-primary-800 to-primary-950 dark:from-primary-950 dark:via-surface-950 dark:to-surface-950"
  >
    <Button
      class="!absolute top-3 right-3 !text-white/90 hover:!bg-white/10 hover:!text-white"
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
        <h1 class="text-3xl font-bold tracking-wide text-white">
          SAD-<span class="text-amarillo-400">UCB</span>
        </h1>
        <!-- La franja amarilla del encabezado, en chico. -->
        <div class="mx-auto mt-2 mb-2 h-1 w-12 rounded-full bg-amarillo-400" aria-hidden="true" />
        <p class="text-sm text-white/80">Sistema de Auditoría Digital · Universidad Católica Boliviana</p>
      </div>
      <!-- El <div> envolvente le da a la transición un único elemento raíz. Ver AppLayout. -->
      <RouterView v-slot="{ Component, route }">
        <Transition name="ruta" mode="out-in">
          <div :key="route.path">
            <component :is="Component" />
          </div>
        </Transition>
      </RouterView>
    </div>
  </div>
</template>
