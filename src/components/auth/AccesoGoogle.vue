<script setup lang="ts">
import Message from 'primevue/message'
import BotonGoogle from '@/components/auth/BotonGoogle.vue'
import DialogoCuentaGoogle from '@/components/auth/DialogoCuentaGoogle.vue'
import { useEntrarConGoogle } from '@/composables/useEntrarConGoogle'
import { googleHabilitado } from '@/lib/google'

/**
 * El bloque de Google de las pantallas de entrada: el botón, sus mensajes, la confirmación de cuenta nueva y el
 * separador con el formulario de correo y contraseña. Sin Client ID configurado no se muestra nada.
 */
defineProps<{ texto?: 'continue_with' | 'signin_with' | 'signup_with' }>()

const habilitado = googleHabilitado()
const { pendiente, entrando, errorGoogle, alRecibirCredencial, alCrearCuenta, alCancelar } =
  useEntrarConGoogle()
</script>

<template>
  <div v-if="habilitado" class="flex flex-col gap-3 mt-3" data-testid="acceso-google">
    <BotonGoogle :texto="texto" :deshabilitado="entrando" @credencial="alRecibirCredencial" />

    <p
      v-if="entrando"
      class="text-sm text-center text-surface-600 dark:text-surface-400"
      role="status"
    >
      <i class="pi pi-spin pi-spinner mr-1.5" aria-hidden="true" />Verificando con Google…
    </p>

    <!-- Recuadro completo, como el error del formulario: no es la validación de un campo. -->
    <Message v-if="errorGoogle" severity="error" :closable="false" class="text-sm" data-testid="error-google">
      {{ errorGoogle }}
    </Message>

    <div class="flex items-center gap-3 text-xs text-surface-600 dark:text-surface-400" aria-hidden="true">
      <span class="h-px flex-1 bg-surface-200 dark:bg-surface-700" />
      o con tu correo
      <span class="h-px flex-1 bg-surface-200 dark:bg-surface-700" />
    </div>

    <DialogoCuentaGoogle :pendiente="pendiente" @creada="alCrearCuenta" @cancelar="alCancelar" />
  </div>
</template>
