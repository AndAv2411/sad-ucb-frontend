import { ref } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { useAuthStore, type CuentaGooglePendiente } from '@/stores/auth'
import { normalizarError } from '@/lib/errores'
import { toastExito } from '@/lib/toast'

/**
 * El flujo de "Continuar con Google", igual en el login y en el registro:
 *
 * 1. El botón devuelve la credencial y se intenta entrar.
 * 2. Si hay cuenta (o se vinculó sola), se entra y se va a donde se iba.
 * 3. Si no la hay, queda `pendiente` y la pantalla abre la confirmación (`DialogoCuentaGoogle`). Cancelar no crea nada.
 */
export function useEntrarConGoogle() {
  const auth = useAuthStore()
  const route = useRoute()
  const router = useRouter()

  const pendiente = ref<CuentaGooglePendiente | null>(null)
  const entrando = ref(false)
  const errorGoogle = ref('')

  function irAlDestino() {
    router.push((route.query.redirect as string) || '/')
  }

  async function alRecibirCredencial(credencial: string) {
    errorGoogle.value = ''
    entrando.value = true
    try {
      const resultado = await auth.loginConGoogle(credencial)
      if (resultado.estado === 'dentro') irAlDestino()
      else pendiente.value = resultado.pendiente
    } catch (e) {
      errorGoogle.value = normalizarError(e).detail
    } finally {
      entrando.value = false
    }
  }

  function alCrearCuenta() {
    pendiente.value = null
    // Por Toast, como el registro con contraseña: sobrevive al cambio de pantalla.
    toastExito('Tu cuenta quedó creada y ya iniciaste sesión.', '¡Bienvenido!')
    irAlDestino()
  }

  function alCancelar() {
    pendiente.value = null
  }

  return { pendiente, entrando, errorGoogle, alRecibirCredencial, alCrearCuenta, alCancelar }
}
