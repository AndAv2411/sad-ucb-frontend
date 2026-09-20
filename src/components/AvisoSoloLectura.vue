<script setup lang="ts">
import Message from 'primevue/message'

/**
 * Aviso para el ADMINISTRADOR que abre un proyecto del que **no** es miembro.
 *
 * Desde el 2026-09-20 su acceso a los proyectos es de solo lectura: administrar
 * el sistema no es lo mismo que firmar trabajo de auditoría (ver
 * `ProyectoSecurity` del backend y `usePermisos`). Sin este cartel, los campos
 * deshabilitados y los botones apagados se leen como una pantalla rota en vez de
 * como la regla que son.
 *
 * Dice además **cómo salir** de la situación, porque hay salida: pedir que lo
 * inviten al equipo. Un aviso que solo niega deja al usuario sin siguiente paso.
 */
defineProps<{ contexto?: 'proyecto' | 'fase' }>()
</script>

<template>
  <Message severity="info" :closable="false" class="mb-3" icon="pi pi-eye">
    <span class="text-sm">
      Estás viendo {{ contexto === 'fase' ? 'esta sub-fase' : 'este proyecto' }} como
      <strong>administrador del sistema</strong>, sin ser parte del equipo: es
      <strong>solo lectura</strong>. Para trabajar acá, pide que te inviten al proyecto.
    </span>
  </Message>
</template>
