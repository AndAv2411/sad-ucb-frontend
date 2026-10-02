<script setup lang="ts">
import { RouterView } from 'vue-router'
import Button from 'primevue/button'
import MarcaSad from '@/components/MarcaSad.vue'
import { useTema } from '@/composables/useTema'

const { tema, alternar } = useTema()

/** Lo que hace el sistema, en tres líneas: es lo primero que ve quien llega (2026-10-02). */
const puntos = [
  {
    icono: 'pi pi-sitemap',
    titulo: 'La planificación completa, en cinco fases',
    detalle: 'Del conocimiento de la entidad al Memorando de Planificación de Auditoría.',
  },
  {
    icono: 'pi pi-verified',
    titulo: 'Tres firmas por sub-fase',
    detalle: 'Elaborado, revisado y aprobado, cada una con su nombre y su fecha.',
  },
  {
    icono: 'pi pi-sparkles',
    titulo: 'Asistencia con inteligencia artificial',
    detalle: 'Sugiere riesgos y procedimientos; el equipo decide y justifica qué acepta.',
  },
]
</script>

<template>
  <!--
    Inicio de sesión y registro: la primera impresión del sistema, en azul institucional (2026-09-28). La tarjeta del
    formulario queda en la superficie clara u oscura de siempre, así que el contraste de los campos no cambia; lo que
    cambia es el marco. El degradado va del azul 541 de la marca hacia su tono más profundo, y en oscuro termina en el
    fondo marino del resto de la app.

    Desde el 2026-10-02, en pantallas anchas la mitad izquierda presenta el sistema (marca y tres puntos) y el
    formulario queda a la derecha; en un celular, la marca va arriba del formulario, como antes.
  -->
  <div
    class="acceso min-h-full relative overflow-hidden grid lg:grid-cols-[minmax(0,1.1fr)_minmax(0,1fr)] bg-gradient-to-br from-primary-700 via-primary-800 to-primary-950 dark:from-primary-950 dark:via-surface-950 dark:to-surface-950"
  >
    <!-- Formas de fondo: estáticas, solo decoran. Dos luces difusas en las esquinas. -->
    <div aria-hidden="true" class="pointer-events-none absolute inset-0">
      <div class="absolute -top-40 -left-32 size-[34rem] rounded-full bg-primary-400/20 blur-3xl" />
      <div class="absolute -bottom-48 right-[-10rem] size-[30rem] rounded-full bg-primary-300/10 blur-3xl" />
    </div>

    <Button
      class="!absolute top-3 right-3 z-10 !text-white/90 hover:!bg-white/10 hover:!text-white"
      text
      rounded
      severity="secondary"
      :aria-label="tema === 'oscuro' ? 'Modo claro' : 'Modo oscuro'"
      @click="alternar"
    >
      <i :class="tema === 'oscuro' ? 'pi pi-sun' : 'pi pi-moon'" />
    </Button>

    <!-- Presentación del sistema: solo en pantallas anchas, donde hay lugar. -->
    <section class="relative hidden lg:flex flex-col justify-center px-14 xl:px-24 py-12 text-white">
      <div class="max-w-lg">
        <MarcaSad class="size-14" />
        <!-- Hay dos `h1`, pero nunca a la vez: este se oculta en un celular y el de abajo en pantallas anchas. -->
        <h1 class="mt-6 text-5xl font-extrabold tracking-tight">
          SAD-<span class="text-amarillo-400">UCB</span>
        </h1>
        <div class="mt-3 h-1 w-14 rounded-full bg-amarillo-400" aria-hidden="true" />
        <p class="mt-4 text-lg leading-relaxed text-white/85">
          Sistema de Auditoría Digital para planificar auditorías financieras, de punta a punta y en equipo.
        </p>

        <ul class="mt-10 flex flex-col gap-6">
          <li v-for="p in puntos" :key="p.titulo" class="flex items-start gap-4">
            <span
              class="grid size-11 shrink-0 place-items-center rounded-xl bg-white/10 ring-1 ring-white/20 text-amarillo-400"
            >
              <i :class="p.icono" class="text-lg" aria-hidden="true" />
            </span>
            <div>
              <p class="font-semibold">{{ p.titulo }}</p>
              <p class="mt-0.5 text-sm leading-relaxed text-white/80">{{ p.detalle }}</p>
            </div>
          </li>
        </ul>

        <p class="mt-12 text-xs text-white/70">Universidad Católica Boliviana «San Pablo»</p>
      </div>
    </section>

    <section class="relative flex items-center justify-center p-4 py-10 lg:p-10">
      <!-- Dos aros concéntricos detrás del formulario: lo enmarcan sin cruzar ningún texto. -->
      <div aria-hidden="true" class="pointer-events-none absolute inset-0 grid place-items-center">
        <div class="col-start-1 row-start-1 size-[40rem] rounded-full border border-white/10" />
        <div class="col-start-1 row-start-1 size-[56rem] rounded-full border border-white/5" />
      </div>
      <div class="relative w-full max-w-md">
        <!-- En un celular la presentación no entra: queda la marca, arriba del formulario. -->
        <div class="mb-6 text-center lg:hidden">
          <MarcaSad class="mx-auto mb-3 size-12" />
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
    </section>
  </div>
</template>
