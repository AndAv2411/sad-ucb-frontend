<script setup lang="ts">
import { computed, ref } from 'vue'
import { RouterLink, useRoute } from 'vue-router'
import Message from 'primevue/message'
import Button from 'primevue/button'
import { useAuthStore } from '@/stores/auth'

/**
 * Aviso para quien se registró con Google y no tiene contraseña: lo manda al perfil a definir una, por si un día Google
 * no está disponible.
 *
 * Es un aviso y no una notificación a propósito. Depende del estado (`tienePassword`): **desaparece solo** en cuanto la
 * contraseña existe. Una notificación quedaría en la lista después de resuelta, y además las notificaciones solo saben
 * llevar a un proyecto o una sub-fase, no al perfil.
 *
 * Va en el layout, no en el panel: quien entra con Google puede llegar directo a un proyecto por la redirección del
 * login. No se muestra en el perfil, que ya tiene la tarjeta para definirla.
 */
const auth = useAuthStore()
const route = useRoute()

/** «Ahora no» lo oculta hasta cerrar la pestaña: el aviso vuelve en la próxima sesión, que es lo que se busca. */
const CLAVE = 'sad_ucb.aviso_password_google_oculto'

function leerOculto(): boolean {
  try {
    return sessionStorage.getItem(CLAVE) === '1'
  } catch {
    return false
  }
}

const oculto = ref(leerOculto())

const visible = computed(
  () => auth.usuario?.tienePassword === false && route.name !== 'perfil' && !oculto.value,
)

function ahoraNo() {
  oculto.value = true
  try {
    sessionStorage.setItem(CLAVE, '1')
  } catch {
    // Sin almacenamiento (ventana privada estricta), se oculta igual en esta vista.
  }
}
</script>

<template>
  <Message v-if="visible" severity="warn" :closable="false" class="mb-4" data-testid="aviso-password-google">
    <div class="flex flex-wrap items-center gap-x-4 gap-y-2">
      <span class="flex-1 min-w-[16rem]">
        Tu cuenta solo entra con Google. Define una contraseña en tu perfil para poder entrar también con tu correo si
        un día Google no está disponible.
      </span>
      <div class="flex items-center gap-2">
        <Button label="Ahora no" severity="secondary" text size="small" data-testid="aviso-password-ahora-no" @click="ahoraNo" />
        <RouterLink v-slot="{ navigate }" :to="{ name: 'perfil' }" custom>
          <Button
            label="Ir a mi perfil"
            icon="pi pi-user"
            size="small"
            data-testid="aviso-password-ir-perfil"
            @click="navigate"
          />
        </RouterLink>
      </div>
    </div>
  </Message>
</template>
