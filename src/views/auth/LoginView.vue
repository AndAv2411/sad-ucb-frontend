<script setup lang="ts">
import { ref } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import Card from 'primevue/card'
import InputText from 'primevue/inputtext'
import Password from 'primevue/password'
import Button from 'primevue/button'
import Message from 'primevue/message'
import { useAuthStore } from '@/stores/auth'
import { normalizarError } from '@/api/http'

const auth = useAuthStore()
const route = useRoute()
const router = useRouter()

const email = ref('')
const password = ref('')
const cargando = ref(false)
const error = ref('')

async function enviar() {
  error.value = ''
  cargando.value = true
  try {
    await auth.login(email.value, password.value)
    const redirect = (route.query.redirect as string) || '/'
    router.push(redirect)
  } catch (e) {
    error.value = normalizarError(e).detail
  } finally {
    cargando.value = false
  }
}
</script>

<template>
  <Card>
    <template #title>Iniciar sesión</template>
    <template #content>
      <form class="flex flex-col gap-4 mt-2" @submit.prevent="enviar">
        <div class="flex flex-col gap-1">
          <label for="email" class="text-sm font-medium">Correo</label>
          <InputText id="email" v-model="email" type="email" autocomplete="email" required fluid />
        </div>
        <div class="flex flex-col gap-1">
          <label for="password" class="text-sm font-medium">Contraseña</label>
          <Password
            input-id="password"
            v-model="password"
            :feedback="false"
            toggle-mask
            autocomplete="current-password"
            required
            fluid
          />
        </div>

        <Message v-if="error" severity="error" size="small" variant="simple">{{ error }}</Message>

        <Button type="submit" label="Entrar" :loading="cargando" fluid />

        <p class="text-sm text-center text-surface-500">
          ¿No tenés cuenta?
          <RouterLink :to="{ name: 'registro' }" class="text-primary-600">Registrate</RouterLink>
        </p>
      </form>
    </template>
  </Card>
</template>
