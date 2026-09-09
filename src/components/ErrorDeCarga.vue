<script setup lang="ts">
import type { Ref } from 'vue'
import Message from 'primevue/message'
import Button from 'primevue/button'
import { mensajeError } from '@/lib/errores'

/**
 * El error de una consulta que no cargó, **con forma de reintentar**.
 *
 * Existe porque hasta el 2026-09-09 la aplicación resolvía esto de dos maneras
 * distintas: `QueryState` mostraba el error con un botón "Reintentar", y otros
 * dieciocho componentes escribían a mano un `<Message severity="error">` con
 * una frase y nada más. En esos, un fallo de red dejaba al usuario mirando
 * "No se pudo cargar el contenido de la fase." sin más salida que recargar la
 * página entera.
 *
 * Reintentar es seguro acá: son todas peticiones de lectura.
 *
 * `QueryState` también lo usa, así que el aspecto del error es literalmente el
 * mismo en toda la aplicación y no puede volver a separarse en dos.
 */

/**
 * Lo mínimo que hace falta de un `useQuery`. Se declara así, y no con
 * `UseQueryReturnType`, para que sirva igual con cualquier dato: acá no se
 * mira el contenido, solo el error y cómo repetir la petición.
 */
export interface ConsultaConError {
  error: Ref<unknown>
  isFetching: Ref<boolean>
  refetch: () => unknown
}

defineProps<{
  consulta: ConsultaConError
  /**
   * Qué no se pudo cargar, en la lengua de la pantalla ("el mapa de calor",
   * "los archivos"). Si no se pasa, se muestra el mensaje del servidor.
   */
  mensaje?: string
}>()
</script>

<template>
  <Message severity="error" :closable="false" class="flex items-center justify-between gap-4">
    <span>{{ mensaje ?? mensajeError(consulta.error.value) }}</span>
    <span class="flex items-center gap-1 shrink-0">
      <Button
        size="small"
        text
        label="Reintentar"
        :loading="consulta.isFetching.value"
        @click="consulta.refetch()"
      />
      <!--
        Salida alternativa, para cuando lo que falló es la pantalla entera y
        quedarse ahí no sirve de nada ("Volver al proyecto"). Va **además** del
        reintento, nunca en su lugar: irse no es lo mismo que volver a intentar.
      -->
      <slot />
    </span>
  </Message>
</template>
