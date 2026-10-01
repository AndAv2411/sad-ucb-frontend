<script setup lang="ts">
import { reactive, ref } from 'vue'
import Card from 'primevue/card'
import Password from 'primevue/password'
import Message from 'primevue/message'
import BotonGoogle from '@/components/auth/BotonGoogle.vue'
import { definirPassword } from '@/api/auth'
import { definirPasswordSchema } from '@/schemas/cambiarPassword'
import { useAuthStore } from '@/stores/auth'
import { normalizarError } from '@/lib/errores'
import { googleHabilitado } from '@/lib/google'
import { toastExito } from '@/lib/toast'

/**
 * Para una cuenta creada con Google, que no tiene contraseña: agregarle una, por si un día Google no está disponible.
 *
 * En vez de la contraseña actual, que no existe, se confirma con Google **en el momento**: el botón de Google hace de
 * "Guardar". Estar logueado no alcanza a propósito —con una sesión robada se podría fijar una contraseña y quedarse con
 * la cuenta—. Al terminar no se cierra ninguna sesión: no se cambió una credencial, se agregó otra.
 */
const auth = useAuthStore()
const habilitado = googleHabilitado()

const form = reactive({ passwordNueva: '', confirmarPassword: '' })
const errores = ref<Record<string, string>>({})
const errorServidor = ref('')
const enviando = ref(false)

async function alConfirmarConGoogle(credencial: string) {
  errores.value = {}
  errorServidor.value = ''
  const r = definirPasswordSchema.safeParse({ ...form })
  if (!r.success) {
    for (const issue of r.error.issues) errores.value[String(issue.path[0])] = issue.message
    return
  }
  enviando.value = true
  try {
    await definirPassword({ credential: credencial, passwordNueva: r.data.passwordNueva })
    form.passwordNueva = ''
    form.confirmarPassword = ''
    // El perfil dice ahora que la cuenta tiene contraseña, y esta tarjeta deja lugar a la de cambiarla.
    await auth.refrescarPerfil()
    toastExito('Ya puedes entrar también con tu correo y esta contraseña.', 'Contraseña definida')
  } catch (e) {
    errorServidor.value = normalizarError(e).detail
  } finally {
    enviando.value = false
  }
}

const claseLabel = 'text-sm font-medium text-surface-900 dark:text-surface-100'
</script>

<template>
  <Card class="mt-5">
    <template #title>Seguridad</template>
    <template #content>
      <div class="flex flex-col gap-4 mt-2 max-w-md" data-testid="definir-password-google">
        <p class="text-sm text-surface-700 dark:text-surface-300">
          Entras con Google y tu cuenta no tiene contraseña. Si quieres poder entrar también con tu correo y una
          contraseña —por ejemplo, si un día Google no está disponible—, escríbela y confirma con tu cuenta de Google.
        </p>

        <template v-if="habilitado">
          <div class="flex flex-col gap-1.5">
            <div class="flex items-baseline justify-between gap-3">
              <label for="passwordDefinir" :class="claseLabel">Contraseña</label>
              <span class="text-xs text-surface-600 dark:text-surface-400 whitespace-nowrap">
                8+ caracteres · una letra · un número
              </span>
            </div>
            <Password
              v-model="form.passwordNueva"
              input-id="passwordDefinir"
              :feedback="false"
              toggle-mask
              autocomplete="new-password"
              fluid
              :invalid="!!errores.passwordNueva"
            />
            <Message v-if="errores.passwordNueva" severity="error" size="small" variant="simple">
              {{ errores.passwordNueva }}
            </Message>
          </div>

          <div class="flex flex-col gap-1.5">
            <label for="confirmarPasswordDefinir" :class="claseLabel">Repetir la contraseña</label>
            <Password
              v-model="form.confirmarPassword"
              input-id="confirmarPasswordDefinir"
              :feedback="false"
              toggle-mask
              autocomplete="new-password"
              fluid
              :invalid="!!errores.confirmarPassword"
            />
            <Message v-if="errores.confirmarPassword" severity="error" size="small" variant="simple">
              {{ errores.confirmarPassword }}
            </Message>
          </div>

          <Message v-if="errorServidor" severity="error" size="small">{{ errorServidor }}</Message>

          <p class="text-sm font-medium text-surface-900 dark:text-surface-100">
            Para guardarla, confirma que eres tú:
          </p>
          <BotonGoogle texto="continue_with" :deshabilitado="enviando" @credencial="alConfirmarConGoogle" />
        </template>

        <Message v-else severity="warn" size="small" variant="simple">
          Para definir una contraseña hace falta el inicio de sesión con Google, que no está disponible ahora. Si la
          necesitas, pídele a un administrador que te la restablezca.
        </Message>
      </div>
    </template>
  </Card>
</template>
