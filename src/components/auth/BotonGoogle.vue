<script setup lang="ts">
import { onBeforeUnmount, onMounted, ref, watch } from 'vue'
import { googleHabilitado, prepararGoogle, soltarGoogle, type GoogleId } from '@/lib/google'
import { useTema } from '@/composables/useTema'

/**
 * El botón oficial de "Continuar con Google". Lo dibuja Google dentro de este contenedor; acá solo se le dice el texto,
 * el tema y el ancho, y se reenvía la credencial que devuelve.
 *
 * Sin Client ID configurado no se dibuja nada: la pantalla queda como antes, solo con contraseña.
 */
const props = withDefaults(
  defineProps<{ texto?: 'continue_with' | 'signin_with' | 'signup_with'; deshabilitado?: boolean }>(),
  { texto: 'continue_with', deshabilitado: false },
)
const emit = defineEmits<{ credencial: [valor: string] }>()

const habilitado = googleHabilitado()
const contenedor = ref<HTMLElement | null>(null)
const estado = ref<'cargando' | 'listo' | 'error'>('cargando')
const { tema } = useTema()
let google: GoogleId | null = null

function recibir(credencial: string) {
  if (!props.deshabilitado) emit('credencial', credencial)
}

/** El ancho lo fija Google al dibujar (entre 200 y 400 px): se toma el del contenedor. */
function dibujar() {
  if (!google || !contenedor.value) return
  const ancho = Math.round(contenedor.value.getBoundingClientRect().width) || 320
  contenedor.value.replaceChildren()
  google.renderButton(contenedor.value, {
    type: 'standard',
    theme: tema.value === 'oscuro' ? 'filled_black' : 'outline',
    size: 'large',
    text: props.texto,
    shape: 'rectangular',
    logo_alignment: 'center',
    width: Math.min(400, Math.max(200, ancho)),
    locale: 'es',
  })
}

onMounted(async () => {
  if (!habilitado) return
  try {
    google = await prepararGoogle(recibir)
    estado.value = 'listo'
    dibujar()
  } catch {
    estado.value = 'error'
  }
})

watch(tema, dibujar)

onBeforeUnmount(() => soltarGoogle(recibir))
</script>

<template>
  <div v-if="habilitado" class="flex flex-col items-center gap-1.5">
    <!-- Alto reservado: sin él, el formulario salta cuando Google termina de dibujar el botón.

         `color-scheme: light` es para el tema oscuro. Google dibuja el botón dentro de un iframe cuyo documento se
         declara claro; con la página en oscuro, los dos esquemas no coinciden y el navegador le pone al iframe un
         fondo blanco opaco, que se veía como un marco blanco alrededor del botón negro. Con el mismo esquema que el
         documento de adentro, el iframe queda transparente y el botón se apoya directo sobre la tarjeta. -->
    <div
      ref="contenedor"
      class="w-full max-w-[400px] min-h-11 flex justify-center [color-scheme:light]"
      :class="{ 'pointer-events-none': deshabilitado }"
      :aria-busy="estado === 'cargando' || deshabilitado"
      data-testid="boton-google"
    />
    <p
      v-if="estado === 'error'"
      class="text-xs text-center text-surface-600 dark:text-surface-400"
      data-testid="boton-google-error"
    >
      No se pudo cargar el botón de Google. Revisa tu conexión, o entra con tu correo y contraseña.
    </p>
  </div>
</template>
