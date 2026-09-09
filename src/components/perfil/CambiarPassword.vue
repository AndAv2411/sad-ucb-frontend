<script setup lang="ts">
import { reactive, ref } from 'vue'
import Card from 'primevue/card'
import Button from 'primevue/button'
import Password from 'primevue/password'
import Message from 'primevue/message'
import { cambiarPassword } from '@/api/auth'
import { cambiarPasswordSchema } from '@/schemas/cambiarPassword'
import { useAuthStore } from '@/stores/auth'
import { normalizarError } from '@/lib/errores'
import { toastExito } from '@/lib/toast'

/**
 * Cambio de contraseña propio, en el perfil.
 *
 * **Lo delicado es lo que pasa después.** El backend invalida *todas* las
 * sesiones del usuario al cambiarla —incluida esta—, así que al volver el 204
 * el token que tenemos ya no sirve: sin hacer nada más, el siguiente request
 * daría 401 y la app expulsaría a quien acaba de hacer lo correcto. Por eso se
 * vuelve a iniciar sesión en el acto con la contraseña nueva, que es la única
 * que tenemos a mano en ese momento.
 *
 * Esa reautenticación **no** anula el efecto buscado: las demás sesiones (otro
 * navegador, otro dispositivo, una robada) siguen invalidadas. Solo se rescata
 * la pestaña desde la que se hizo el cambio.
 */
const auth = useAuthStore()

const form = reactive({ passwordActual: '', passwordNueva: '', confirmarPassword: '' })
const errores = ref<Record<string, string>>({})
const errorServidor = ref('')
const enviando = ref(false)

function limpiar() {
  form.passwordActual = ''
  form.passwordNueva = ''
  form.confirmarPassword = ''
}

async function onSubmit() {
  errores.value = {}
  errorServidor.value = ''

  const r = cambiarPasswordSchema.safeParse({ ...form })
  if (!r.success) {
    for (const issue of r.error.issues) errores.value[String(issue.path[0])] = issue.message
    return
  }

  const email = auth.usuario?.email
  if (!email) return

  enviando.value = true
  try {
    await cambiarPassword({
      passwordActual: r.data.passwordActual,
      passwordNueva: r.data.passwordNueva,
    })
    // La sesión actual acaba de morir: se rehace antes de cualquier otra cosa.
    await auth.login(email, r.data.passwordNueva)
    limpiar()
    toastExito(
      'Se cerraron tus sesiones en otros dispositivos; en este sigues conectado.',
      'Contraseña actualizada',
    )
  } catch (e) {
    const error = normalizarError(e)
    // El 401 es "la contraseña actual no coincide", y es el error más común:
    // se marca sobre ese campo en vez de mandarlo a un aviso general, para que
    // se vea dónde está el problema.
    if (error.status === 401) errores.value.passwordActual = error.detail
    else errorServidor.value = error.detail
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
      <form class="flex flex-col gap-4 mt-2 max-w-md" @submit.prevent="onSubmit">
        <Message v-if="errorServidor" severity="error" size="small">{{ errorServidor }}</Message>

        <div class="flex flex-col gap-1.5">
          <label for="passwordActual" :class="claseLabel">Contraseña actual</label>
          <Password
            input-id="passwordActual"
            v-model="form.passwordActual"
            :feedback="false"
            toggle-mask
            autocomplete="current-password"
            fluid
            :invalid="!!errores.passwordActual"
          />
          <Message v-if="errores.passwordActual" severity="error" size="small" variant="simple">
            {{ errores.passwordActual }}
          </Message>
        </div>

        <div class="flex flex-col gap-1.5">
          <div class="flex items-baseline justify-between gap-3">
            <label for="passwordNueva" :class="claseLabel">Contraseña nueva</label>
            <span class="text-xs text-surface-600 dark:text-surface-400 whitespace-nowrap">
              8+ caracteres · una letra · un número
            </span>
          </div>
          <Password
            input-id="passwordNueva"
            v-model="form.passwordNueva"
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
          <label for="confirmarPasswordNueva" :class="claseLabel">Repetir la nueva</label>
          <Password
            input-id="confirmarPasswordNueva"
            v-model="form.confirmarPassword"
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

        <p class="text-xs text-surface-600 dark:text-surface-400">
          Al cambiarla se cerrarán tus sesiones en otros navegadores y dispositivos. En este
          seguirás conectado.
        </p>

        <div class="flex justify-end">
          <Button type="submit" label="Cambiar contraseña" icon="pi pi-lock" :loading="enviando" />
        </div>
      </form>
    </template>
  </Card>
</template>
