<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import Dialog from 'primevue/dialog'
import Button from 'primevue/button'
import InputText from 'primevue/inputtext'
import Message from 'primevue/message'
import { useAuthStore, type CuentaGooglePendiente } from '@/stores/auth'
import { normalizarError } from '@/lib/errores'
import { MAX_NOMBRE_USUARIO } from '@/schemas/limites'

/**
 * La confirmación antes de crear una cuenta con Google.
 *
 * Existe por cómo funciona el sistema: a los proyectos se entra por **invitación al correo**. Si alguien entra sin
 * querer con su Gmail personal en vez del institucional, crear la cuenta en silencio lo dejaría con una cuenta vacía, y
 * la invitación de su docente, que va al otro correo, no le llegaría nunca. Acá ve con qué correo va a quedar antes de
 * crearla, y puede volver atrás.
 */
const props = defineProps<{ pendiente: CuentaGooglePendiente | null }>()
const emit = defineEmits<{ creada: []; cancelar: [] }>()

const auth = useAuthStore()
const nombre = ref('')
const creando = ref(false)
const error = ref('')

watch(
  () => props.pendiente,
  (p) => {
    nombre.value = p?.nombre ?? ''
    error.value = ''
  },
  { immediate: true },
)

const nombreValido = computed(() => nombre.value.trim().length > 0)

async function crear() {
  if (!props.pendiente || !nombreValido.value) return
  creando.value = true
  error.value = ''
  try {
    await auth.registrarConGoogle(props.pendiente.credential, nombre.value.trim())
    emit('creada')
  } catch (e) {
    error.value = normalizarError(e).detail
  } finally {
    creando.value = false
  }
}
</script>

<template>
  <Dialog
    :visible="pendiente !== null"
    modal
    header="Crear tu cuenta"
    class="w-[min(30rem,92vw)]"
    :closable="!creando"
    @update:visible="(v: boolean) => !v && emit('cancelar')"
  >
    <div v-if="pendiente" class="flex flex-col gap-4">
      <p class="text-sm text-surface-700 dark:text-surface-300">
        No hay una cuenta de SAD-UCB para
        <span class="font-medium text-surface-900 dark:text-surface-0" data-testid="correo-google">{{
          pendiente.email
        }}</span
        >. ¿Quieres crearla con esta cuenta de Google?
      </p>

      <div class="flex flex-col gap-1.5">
        <label for="nombreCuentaGoogle" class="text-sm font-medium text-surface-900 dark:text-surface-100">
          Nombre completo
        </label>
        <InputText
          id="nombreCuentaGoogle"
          v-model="nombre"
          autocomplete="name"
          :maxlength="MAX_NOMBRE_USUARIO"
          :invalid="!nombreValido"
          fluid
        />
        <Message v-if="!nombreValido" severity="error" size="small" variant="simple">
          Escribe tu nombre: es el que verán tus compañeros y docentes.
        </Message>
      </div>

      <Message severity="info" size="small" variant="simple">
        Las invitaciones a proyectos llegan al correo con el que te inviten. Si te van a invitar con otro correo (por
        ejemplo, el institucional), usa esa cuenta de Google.
      </Message>

      <Message v-if="error" severity="error" :closable="false" class="text-sm">{{ error }}</Message>
    </div>

    <template #footer>
      <div class="flex w-full flex-wrap items-center justify-end gap-2">
        <Button
          label="Usar otra cuenta de Google"
          severity="secondary"
          text
          :disabled="creando"
          data-testid="otra-cuenta-google"
          @click="emit('cancelar')"
        />
        <Button
          label="Crear mi cuenta"
          icon="pi pi-user-plus"
          :loading="creando"
          :disabled="!nombreValido"
          data-testid="crear-cuenta-google"
          @click="crear"
        />
      </div>
    </template>
  </Dialog>
</template>
