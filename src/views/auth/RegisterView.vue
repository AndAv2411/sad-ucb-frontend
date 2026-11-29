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
import AccesoGoogle from '@/components/auth/AccesoGoogle.vue'
import { useAuthStore } from '@/stores/auth'
import { normalizarError } from '@/lib/errores'
import { toastExito } from '@/lib/toast'
import { registroSchema, type RegistroForm } from '@/schemas/auth'
import { dominiosParaMostrar, dominiosRegistro, registroConPassword } from '@/lib/dominiosRegistro'

const dominios = dominiosRegistro()
const conPassword = registroConPassword()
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
    // El alta deja la sesión iniciada (el store hace `login()` después del
    // registro), así que se navega al panel. El aviso va por Toast porque
    // sobrevive al cambio de pantalla: un mensaje dentro del formulario se
    // perdería en el mismo instante en que se muestra.
    toastExito(`Tu cuenta quedó creada y ya iniciaste sesión.`, '¡Bienvenido!')
    router.push({ name: 'dashboard' })
  } catch (e) {
    // El error se muestra en el formulario, no como Toast: acá el usuario se
    // queda en la pantalla y necesita leerlo con calma (por ejemplo, "ese
    // correo ya está registrado") para poder corregir y reintentar.
    errorServidor.value = normalizarError(e).detail
  } finally {
    cargando.value = false
  }
}

const claseLabel = 'etiqueta-campo'
</script>

<template>
  <Card>
    <template #title>Crear cuenta</template>
    <template #subtitle>Regístrate para empezar a trabajar en proyectos</template>
    <template #content>
      <AccesoGoogle texto="signup_with" />
      <!--
        Sin el formulario de contraseña mientras no haya verificación por correo (revisión del 2026-11-29): no comprobaba
        que la persona fuera dueña del correo. Ver `registroConPassword`.
      -->
      <template v-if="!conPassword">
        <p class="mt-4 text-sm texto-secundario" data-testid="registro-solo-google">
          La cuenta se crea con tu cuenta de Google del correo institucional{{
            dominios.length ? ` (${dominiosParaMostrar(dominios)})` : ''
          }}.
        </p>
        <p class="mt-4 text-sm text-center texto-secundario">
          ¿Ya tienes cuenta?
          <RouterLink
            :to="{ name: 'login' }"
            class="inline-block py-1 -my-1 text-primary-600 dark:text-primary-400 font-medium"
          >
            Inicia sesión
          </RouterLink>
        </p>
      </template>
      <Form
        v-else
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
          <div class="flex items-baseline justify-between gap-3">
            <label for="email" :class="claseLabel">Correo</label>
            <span v-if="dominios.length" class="text-xs texto-secundario whitespace-nowrap" data-testid="dominios-registro">
              institucional ({{ dominiosParaMostrar(dominios) }})
            </span>
          </div>
          <InputText id="email" name="email" type="email" autocomplete="email" size="large" fluid />
          <Message v-if="$form.email?.invalid" severity="error" size="small" variant="simple">
            {{ $form.email.error?.message }}
          </Message>
        </div>

        <div class="flex flex-col gap-1.5">
          <div class="flex items-baseline justify-between gap-3">
            <label for="password" :class="claseLabel">Contraseña</label>
            <span class="text-xs texto-secundario whitespace-nowrap">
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

        <!-- Recuadro completo (sin `variant="simple"`): un error de servidor no
             puede leerse igual que la validación de un campo suelto. -->
        <Message v-if="errorServidor" severity="error" :closable="false" class="text-sm">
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

        <p class="text-sm text-center texto-secundario">
          ¿Ya tienes cuenta?
          <RouterLink
            :to="{ name: 'login' }"
            class="inline-block py-1 -my-1 text-primary-600 dark:text-primary-400 font-medium"
          >
            Inicia sesión
          </RouterLink>
        </p>
      </Form>
    </template>
  </Card>
</template>
