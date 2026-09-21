<script setup lang="ts">
import { reactive, ref } from 'vue'
import { useRouter } from 'vue-router'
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
 * Pantalla obligatoria de quien entró con una contraseña que le generó un
 * administrador. Mientras no defina una propia, el backend le responde 403 en
 * todo lo demás y el guard del router no la deja ir a ninguna otra parte.
 *
 * **Por qué pide la contraseña temporal si la acaba de tipear en el login.**
 * Nadie la guarda: `auth.login()` la usa y la descarta. Las alternativas eran
 * arrastrarla en memoria —se pierde con un F5 o al abrir otra pestaña, y esta
 * pantalla quedaría muerta— o escribirla en `sessionStorage`, que es dejar una
 * credencial en claro en el disco. Pedirla de nuevo no cuesta un endpoint nuevo,
 * sobrevive a la recarga, y encima **prueba posesión**: alguien que robara el
 * token durante esta ventana no podría apoderarse de la cuenta.
 *
 * El resto del flujo es el mismo de `CambiarPassword.vue`, incluido el detalle
 * de que cambiar la contraseña mata la sesión actual y hay que rehacerla en el
 * acto con la nueva.
 *
 * El botón de cerrar sesión no es decorativo: sin él, alguien que anotó mal la
 * contraseña quedaría atrapado acá, sin navegación y sin salida.
 */
const auth = useAuthStore()
const router = useRouter()

const form = reactive({ passwordActual: '', passwordNueva: '', confirmarPassword: '' })
const errores = ref<Record<string, string>>({})
const errorServidor = ref('')
const enviando = ref(false)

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
    // La sesión actual acaba de morir; se rehace antes de navegar. Al volver,
    // el perfil ya trae passwordTemporal en false y el guard deja pasar.
    await auth.login(email, r.data.passwordNueva)
    toastExito('Ya puedes usar el sistema con normalidad.', 'Contraseña definida')
    await router.replace({ name: 'dashboard' })
  } catch (e) {
    const error = normalizarError(e)
    // El 401 es "la contraseña temporal no coincide". El caso real detrás de
    // esto suele ser que hubo DOS restablecimientos y la persona está probando
    // con el primero, así que el mensaje dice qué hacer y no solo qué falló.
    if (error.status === 401) {
      errores.value.passwordActual =
        'La contraseña temporal no coincide. Pide a un administrador que te genere otra.'
    } else {
      errorServidor.value = error.detail
    }
  } finally {
    enviando.value = false
  }
}

async function cerrarSesion() {
  await auth.logout()
  await router.replace({ name: 'login' })
}

const claseLabel = 'text-sm font-medium text-surface-900 dark:text-surface-100'
</script>

<template>
  <Card>
    <template #title>Define tu contraseña</template>
    <template #content>
      <p class="text-sm text-surface-600 dark:text-surface-400 mb-5">
        Un administrador restableció tu contraseña. Para volver a usar el sistema tienes que elegir
        una propia: así eres la única persona que la conoce.
      </p>

      <form class="flex flex-col gap-4" @submit.prevent="onSubmit">
        <Message v-if="errorServidor" severity="error" size="small">{{ errorServidor }}</Message>

        <div class="flex flex-col gap-1.5">
          <label for="passwordTemporal" :class="claseLabel">Contraseña temporal</label>
          <Password
            input-id="passwordTemporal"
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
          <p v-else class="text-xs text-surface-600 dark:text-surface-400">
            La que te entregó el administrador, la misma con la que acabas de entrar.
          </p>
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

        <Button
          type="submit"
          label="Definir contraseña y entrar"
          icon="pi pi-lock"
          :loading="enviando"
          fluid
        />
      </form>

      <div class="mt-5 text-center">
        <Button
          label="Cerrar sesión"
          severity="secondary"
          text
          size="small"
          @click="cerrarSesion"
        />
      </div>
    </template>
  </Card>
</template>
