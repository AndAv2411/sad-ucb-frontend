<script setup lang="ts">
import { ref } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { Form, type FormSubmitEvent } from '@primevue/forms'
import { zodResolver } from '@primevue/forms/resolvers/zod'
import Card from 'primevue/card'
import InputText from 'primevue/inputtext'
import Password from 'primevue/password'
import Button from 'primevue/button'
import Message from 'primevue/message'
import AccesoGoogle from '@/components/auth/AccesoGoogle.vue'
import { useAuthStore } from '@/stores/auth'
import { normalizarError } from '@/lib/errores'
import { loginSchema, type LoginForm } from '@/schemas/auth'

const auth = useAuthStore()
const route = useRoute()
const router = useRouter()

const resolver = zodResolver(loginSchema)
const cargando = ref(false)
const errorServidor = ref('')

async function onSubmit({ valid, values }: FormSubmitEvent) {
  if (!valid) return
  const { email, password } = values as LoginForm
  errorServidor.value = ''
  cargando.value = true
  try {
    await auth.login(email, password)
    router.push((route.query.redirect as string) || '/')
  } catch (e) {
    errorServidor.value = normalizarError(e).detail
  } finally {
    cargando.value = false
  }
}
</script>

<template>
  <Card>
    <template #title>Iniciar sesión</template>
    <template #subtitle>Ingresa con tu cuenta institucional</template>
    <template #content>
      <AccesoGoogle texto="signin_with" />
      <Form
        v-slot="$form"
        :resolver="resolver"
        :initial-values="{ email: '', password: '' }"
        :validate-on-blur="true"
        :validate-on-value-update="false"
        class="flex flex-col gap-4 mt-3"
        @submit="onSubmit"
      >
        <div class="flex flex-col gap-1.5">
          <label for="email" class="text-sm font-medium text-surface-900 dark:text-surface-100">
            Correo
          </label>
          <InputText id="email" name="email" type="email" autocomplete="email" size="large" fluid />
          <Message v-if="$form.email?.invalid" severity="error" size="small" variant="simple">
            {{ $form.email.error?.message }}
          </Message>
        </div>

        <div class="flex flex-col gap-1.5">
          <label for="password" class="text-sm font-medium text-surface-900 dark:text-surface-100">
            Contraseña
          </label>
          <Password
            input-id="password"
            name="password"
            :feedback="false"
            toggle-mask
            autocomplete="current-password"
            size="large"
            fluid
          />
          <Message v-if="$form.password?.invalid" severity="error" size="small" variant="simple">
            {{ $form.password.error?.message }}
          </Message>
        </div>

        <!-- Mismo criterio que en el registro: el error del servidor
             ("credenciales inválidas") se muestra como recuadro, no como texto
             suelto, para que no se confunda con la validación de un campo. -->
        <Message v-if="errorServidor" severity="error" :closable="false" class="text-sm">
          {{ errorServidor }}
        </Message>

        <Button type="submit" label="Entrar" :loading="cargando" size="large" fluid class="mt-1" />

        <p class="text-sm text-center text-surface-600 dark:text-surface-400">
          ¿No tienes cuenta?
          <RouterLink
            :to="{ name: 'registro' }"
            class="inline-block py-1 -my-1 text-primary-600 dark:text-primary-400 font-medium"
          >
            Regístrate
          </RouterLink>
        </p>
      </Form>
    </template>
  </Card>
</template>
