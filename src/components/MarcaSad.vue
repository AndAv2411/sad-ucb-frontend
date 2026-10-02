<script setup lang="ts">
/**
 * La marca de SAD-UCB (2026-10-02, «maquillaje» antes de volver a mostrar el sistema): un documento con un visto, o
 * sea un documento revisado, que es lo que hace el sistema. Azul 541 y amarillo 116 de la UCB (ver `assets/theme.ts`).
 * La misma figura es el ícono de la pestaña (`public/favicon.svg`).
 *
 * - Por defecto va **sobre azul** (la barra de arriba, el inicio de sesión): el cuadro es un vidrio blanco
 *   translúcido, porque un cuadro azul sobre fondo azul desaparece.
 * - `solida`: el cuadro en el azul de la marca, para un fondo claro.
 *
 * Decorativa: siempre va junto al nombre «SAD-UCB», que es lo que se lee.
 */
withDefaults(defineProps<{ solida?: boolean }>(), { solida: false })
</script>

<template>
  <svg viewBox="0 0 32 32" aria-hidden="true" focusable="false" class="shrink-0">
    <rect v-if="solida" width="32" height="32" rx="8" fill="#005289" />
    <rect
      v-else
      x="0.5"
      y="0.5"
      width="31"
      height="31"
      rx="7.5"
      fill="rgb(255 255 255 / 0.12)"
      stroke="rgb(255 255 255 / 0.3)"
    />
    <path
      d="M10.5 6.75h7.25l4.75 4.75v13a1.25 1.25 0 0 1-1.25 1.25H10.5a1.25 1.25 0 0 1-1.25-1.25V8a1.25 1.25 0 0 1 1.25-1.25z"
      fill="none"
      stroke="#fff"
      stroke-width="1.9"
      stroke-linejoin="round"
    />
    <path d="M17.6 6.9v4.75h4.75" fill="none" stroke="#fff" stroke-width="1.9" stroke-linejoin="round" />
    <path
      d="M12.6 18.2l2.5 2.5 4.6-4.9"
      fill="none"
      stroke="#FFCD00"
      stroke-width="2.5"
      stroke-linecap="round"
      stroke-linejoin="round"
    />
  </svg>
</template>
