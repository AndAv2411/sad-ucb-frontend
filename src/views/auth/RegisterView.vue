<script setup lang="ts">
import { ref } from 'vue'
import { useRouter } from 'vue-router'
import Card from 'primevue/card'
import InputText from 'primevue/inputtext'
import Password from 'primevue/password'
import Button from 'primevue/button'
import Message from 'primevue/message'
import { useAuthStore } from '@/stores/auth'
import { normalizarError } from '@/api/http'

const auth = useAuthStore()
const router = useRouter()

const nombre = ref('')
const email = ref('')
const password = ref('')
const cargando = ref(false)
const error = ref('')

async function enviar() {
  error.value = ''
  cargando.value = true
  try {
    await auth.register(nombre.value, email.value, password.value)
    router.push({ name: 'dashboard' })
  } catch (e) {
    error.value = normalizarError(e).detail
  } finally {
    cargando.value = false
  }
}
</script>

<template>
  <Card>
    <template #title>Crear cuenta</template>
    <template #content>
      <form class="flex flex-col gap-4 mt-2" @submit.prevent="enviar">
        <div class="flex flex-col gap-1">
          <label for="nombre" class="text-sm font-medium">Nombre completo</label>
          <InputText id="nombre" v-model="nombre" required fluid />
        </div>
        <div class="flex flex-col gap-1">
          <label for="email" class="text-sm font-medium">Correo</label>
          <InputText id="email" v-model="email" type="email" autocomplete="email" required fluid />
        </div>
        <div class="flex flex-col gap-1">
          <label for="password" class="text-sm font-medium">Contraseña</label>
          <Password
            input-id="password"
            v-model="password"
            toggle-mask
            autocomplete="new-password"
            required
            fluid
          />
        </div>

        <Message v-if="error" severity="error" size="small" variant="simple">{{ error }}</Message>

        <Button type="submit" label="Registrarme" :loading="cargando" fluid />

        <p class="text-sm text-center text-surface-500">
          ¿Ya tenés cuenta?
          <RouterLink :to="{ name: 'login' }" class="text-primary-600">Iniciá sesión</RouterLink>
        </p>
      </form>
    </template>
  </Card>
</template>
