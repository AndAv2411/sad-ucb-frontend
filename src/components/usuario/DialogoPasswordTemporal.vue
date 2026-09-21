<script setup lang="ts">
import { ref, watch } from 'vue'
import Dialog from 'primevue/dialog'
import Button from 'primevue/button'
import Message from 'primevue/message'
import { toastAdvertencia } from '@/lib/toast'

/**
 * Muestra la contraseña temporal recién generada. **Es la única vez que se
 * puede ver.**
 *
 * Cuando este diálogo aparece, del lado del servidor ya solo queda el hash: si
 * se cierra sin copiarla, esa contraseña no la recupera nadie. De ahí todo lo
 * que sigue.
 *
 * **No se puede cerrar por accidente.** En PrimeVue son tres props
 * independientes, y hacen falta las tres: sin `closable` igual queda la Escape,
 * y sin `dismissableMask` igual cierra un clic al costado. La única salida es el
 * botón, que dice explícitamente que ya la copiaste.
 *
 * **El remedio está escrito.** Perder la contraseña no es un callejón sin
 * salida —se genera otra y la anterior deja de servir—, pero eso hay que
 * decirlo acá, no dejar que se descubra.
 *
 * **Copiar puede fallar y hay que avisarlo.** `navigator.clipboard` exige
 * contexto seguro y puede rechazarse por permisos; si fallara en silencio, el
 * administrador cerraría el diálogo convencido de que copió. Por eso el error
 * se avisa, y por eso la contraseña está siempre visible y seleccionable a
 * mano: el portapapeles es la comodidad, no el mecanismo.
 *
 * La contraseña no sale de acá: no va a un toast, ni a la URL, ni al historial
 * de navegación, ni queda guardada para "volver a verla".
 */
const props = defineProps<{
  /** La contraseña generada. `null` cierra el diálogo. */
  password: string | null
  /** A quién se le restableció, para que no haya duda de a quién dársela. */
  nombre: string
}>()

const emit = defineEmits<{ cerrar: [] }>()

const copiada = ref(false)

// Si se restablece a otra persona sin recargar, el acuse de "copiada" no puede
// quedar del anterior: sería decir que ya se guardó algo que no se guardó.
watch(
  () => props.password,
  () => {
    copiada.value = false
  },
)

async function copiar() {
  if (!props.password) return
  try {
    await navigator.clipboard.writeText(props.password)
    copiada.value = true
  } catch {
    toastAdvertencia(
      'No se pudo copiar al portapapeles. Selecciónala y cópiala a mano.',
      'Copia manual',
    )
  }
}
</script>

<template>
  <Dialog
    :visible="password !== null"
    modal
    :closable="false"
    :close-on-escape="false"
    :dismissable-mask="false"
    header="Contraseña temporal generada"
    class="w-[min(30rem,92vw)]"
  >
    <div class="flex flex-col gap-4">
      <p class="text-sm text-surface-700 dark:text-surface-300">
        Entrégasela a <span class="font-medium">{{ nombre }}</span
        >. Al iniciar sesión con ella, lo primero que el sistema le va a pedir es definir una
        contraseña propia.
      </p>

      <div
        class="rounded-lg border border-surface-200 dark:border-surface-700 bg-surface-50 dark:bg-surface-800 px-4 py-3 text-center"
      >
        <code
          class="select-all font-mono text-xl tracking-wider text-surface-900 dark:text-surface-0"
          data-test="password-temporal"
          >{{ password }}</code
        >
      </div>

      <Message severity="warn" size="small" variant="simple">
        Guárdala antes de cerrar: no se vuelve a mostrar. Si la pierdes, genera otra — la de ahora
        dejará de servir.
      </Message>
    </div>

    <template #footer>
      <div class="flex w-full items-center justify-between gap-3">
        <Button
          data-test="copiar-password"
          :label="copiada ? 'Copiada' : 'Copiar'"
          :icon="copiada ? 'pi pi-check' : 'pi pi-copy'"
          :severity="copiada ? 'success' : 'secondary'"
          outlined
          @click="copiar"
        />
        <Button
          data-test="cerrar-password"
          label="Ya la copié"
          icon="pi pi-lock"
          @click="emit('cerrar')"
        />
      </div>
    </template>
  </Dialog>
</template>
