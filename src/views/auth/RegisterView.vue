<script setup lang="ts">
import { ref } from 'vue'
import { useRouter } from 'vue-router'
import { Form, type FormSubmitEvent } from '@primevue/forms'
import { zodResolver } from '@primevue/forms/resolvers/zod'
import Card from 'primevue/card'
import InputText from 'primevue/inputtext'
import Password from 'primevue/password'
import Button from 'primevue/button'
import Message from 'primevue/message'
import { useAuthStore } from '@/stores/auth'
import { normalizarError } from '@/lib/errores'
import { registroSchema, type RegistroForm } from '@/schemas/auth'

const auth = useAuthStore()
const router = useRouter()

const resolver = zodResolver(registroSchema)
const cargando = ref(false)
const errorServidor = ref('')

async function onSubmit({ valid, values }: FormSubmitEvent) {
  if (!valid) return
  const { nombre, email, password } = values as RegistroForm
  errorServidor.value = ''
  cargando.value = true
  try {
    await auth.register(nombre, email, password)
    router.push({ name: 'dashboard' })
  } catch (e) {
    errorServidor.value = normalizarError(e).detail
  } finally {
    cargando.value = false
  }
}

const claseLabel = 'text-sm font-medium text-surface-900 dark:text-surface-100'
</script>

<template>
  <Card>
    <template #title>Crear cuenta</template>
    <template #subtitle>Regístrate para empezar a trabajar en proyectos</template>
    <template #content>
      <Form
        v-slot="$form"
        :resolver="resolver"
        :initial-values="{ nombre: '', email: '', password: '', confirmarPassword: '' }"
        :validate-on-blur="true"
        :validate-on-value-update="false"
        class="flex flex-col gap-4 mt-3"
        @submit="onSubmit"
      >
        <div class="flex flex-col gap-1.5">
          <label for="nombre" :class="claseLabel">Nombre completo</label>
          <InputText id="nombre" name="nombre" autocomplete="name" size="large" fluid />
          <Message v-if="$form.nombre?.invalid" severity="error" size="small" variant="simple">
            {{ $form.nombre.error?.message }}
          </Message>
        </div>

        <div class="flex flex-col gap-1.5">
          <label for="email" :class="claseLabel">Correo</label>
          <InputText id="email" name="email" type="email" autocomplete="email" size="large" fluid />
          <Message v-if="$form.email?.invalid" severity="error" size="small" variant="simple">
            {{ $form.email.error?.message }}
          </Message>
        </div>

        <div class="flex flex-col gap-1.5">
          <div class="flex items-baseline justify-between gap-3">
            <label for="password" :class="claseLabel">Contraseña</label>
            <span class="text-xs text-surface-500 whitespace-nowrap">
              8+ caracteres · una letra · un número
            </span>
          </div>
          <Password
            input-id="password"
            name="password"
            :feedback="false"
            toggle-mask
            autocomplete="new-password"
            size="large"
            fluid
          />
          <Message v-if="$form.password?.invalid" severity="error" size="small" variant="simple">
            {{ $form.password.error?.message }}
          </Message>
        </div>

        <div class="flex flex-col gap-1.5">
          <label for="confirmarPassword" :class="claseLabel">Confirmar contraseña</label>
          <Password
            input-id="confirmarPassword"
            name="confirmarPassword"
            :feedback="false"
            toggle-mask
            autocomplete="new-password"
            size="large"
            fluid
          />
          <Message
            v-if="$form.confirmarPassword?.invalid"
            severity="error"
            size="small"
            variant="simple"
          >
            {{ $form.confirmarPassword.error?.message }}
          </Message>
        </div>

        <Message v-if="errorServidor" severity="error" size="small" variant="simple">
          {{ errorServidor }}
        </Message>

        <Button
          type="submit"
          label="Registrarme"
          :loading="cargando"
          size="large"
          fluid
          class="mt-1"
        />

        <p class="text-sm text-center text-surface-500">
          ¿Ya tienes cuenta?
          <RouterLink :to="{ name: 'login' }" class="text-primary-600 font-medium">
            Inicia sesión
          </RouterLink>
        </p>
      </Form>
    </template>
  </Card>
</template>
