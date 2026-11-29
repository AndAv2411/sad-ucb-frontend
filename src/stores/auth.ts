import { ref, computed } from 'vue'
import { defineStore } from 'pinia'
import * as authApi from '@/api/auth'
import type { UsuarioActual } from '@/api/auth'
import {
  clearTokens,
  getAccessToken,
  haySesion,
  registrarOnCambioEnOtraPestana,
  registrarOnSesionExpirada,
  setTokens,
  usuarioDelToken,
} from '@/api/session'
import { toastAdvertencia } from '@/lib/toast'
import { normalizarError, sesionRechazada } from '@/lib/errores'

/** Quien entró con Google y todavía no tiene cuenta: lo que hace falta para preguntarle y crearla. */
export interface CuentaGooglePendiente {
  /** El mismo ID token: se reenvía al confirmar (dura una hora). */
  credential: string
  email: string
  /** El nombre del perfil de Google, como sugerencia editable. */
  nombre: string
}

export type ResultadoGoogle =
  | { estado: 'dentro' }
  | { estado: 'sin-cuenta'; pendiente: CuentaGooglePendiente }
import { queryClient } from '@/lib/query'
import { limpiarConsultasIa } from '@/lib/consultasIa'
import { limpiarBorradoresPoblacion } from '@/lib/borradoresPoblacion'

export const useAuthStore = defineStore('auth', () => {
  const usuario = ref<UsuarioActual | null>(null)
  const cargandoPerfil = ref(false)

  // `usuario.value` primero: es la única dependencia reactiva (haySesion() lee
  // localStorage, que no lo es). Si evaluara haySesion() primero y diera false,
  // el `&&` cortaría antes de leer `usuario.value` y el computed nunca se
  // recalcularía al iniciar sesión.
  const autenticado = computed(() => usuario.value !== null && haySesion())
  const esAdministrador = computed(() => usuario.value?.rolSistema === 'ADMINISTRADOR')

  /** Guarda el par de tokens y carga el perfil (/auth/login no devuelve el usuario). */
  async function establecerSesion(tokens: authApi.TokenResponse) {
    // Segunda barrera: iniciar sesión también vacía la caché, para cubrir
    // cualquier camino que llegue acá sin haber pasado por `limpiar()`.
    queryClient.clear()
    limpiarConsultasIa()
    limpiarBorradoresPoblacion()
    setTokens({ accessToken: tokens.accessToken, refreshToken: tokens.refreshToken })
    usuario.value = await authApi.me()
  }

  async function login(email: string, password: string) {
    const tokens = await authApi.login({ email, password })
    await establecerSesion(tokens)
  }

  /**
   * Registro. El backend NO loguea automáticamente (no devuelve tokens),
   * así que después del alta hacemos login con las mismas credenciales.
   */
  async function register(nombre: string, email: string, password: string) {
    await authApi.register({ nombre, email, password })
    await login(email, password)
  }

  /**
   * Entrar con Google. Si no hay cuenta para ese correo **no** se crea sola: vuelve `sin-cuenta` para que la pantalla
   * pregunte, mostrando el correo. Crearla en silencio era el riesgo de entrar con la cuenta de Google equivocada (el
   * Gmail personal en vez del institucional) y quedar con una cuenta vacía a la que no llegan las invitaciones.
   */
  async function loginConGoogle(credential: string): Promise<ResultadoGoogle> {
    try {
      await establecerSesion(await authApi.loginConGoogle(credential))
      return { estado: 'dentro' }
    } catch (e) {
      const { status, problem } = normalizarError(e)
      if (status === 404 && problem?.title === 'Cuenta no registrada') {
        return {
          estado: 'sin-cuenta',
          pendiente: {
            credential,
            email: String(problem.email ?? ''),
            nombre: String(problem.nombre ?? ''),
          },
        }
      }
      throw e
    }
  }

  /** Crea la cuenta confirmada y deja la sesión iniciada (el backend ya devuelve los tokens). */
  async function registrarConGoogle(credential: string, nombre: string) {
    await establecerSesion(await authApi.registrarConGoogle(credential, nombre))
  }

  /**
   * Rehidrata el perfil al recargar la página si hay tokens guardados.
   *
   * **Solo cierra la sesión si el servidor dice que la sesión no vale** (401 o
   * 403). Antes cerraba ante cualquier fallo, y eso incluía los que no dicen
   * nada sobre la sesión: el backend apagado, un corte de red, un 500. El
   * efecto era que con el backend caído la aplicación te expulsaba al login y
   * **te borraba los tokens**, que seguían siendo perfectamente válidos; al
   * volver el servidor había que iniciar sesión otra vez sin motivo.
   *
   * Es el mismo criterio que ya aplicaba `refrescarPerfil()` acá abajo: un
   * refresco fallido no es motivo para cerrar la sesión. Solo que `restaurar()`
   * no lo seguía.
   */
  async function restaurar() {
    if (!haySesion() || usuario.value) return
    cargandoPerfil.value = true
    try {
      usuario.value = await authApi.me()
    } catch (e) {
      if (sesionRechazada(e)) limpiar()
    } finally {
      cargandoPerfil.value = false
    }
  }

  /**
   * Vuelve a pedir el perfil aunque ya haya uno cargado — lo que `restaurar()`
   * no hace, porque sale temprano si la sesión ya está hidratada.
   *
   * Hace falta cuando el propio usuario se edita desde la gestión de usuarios:
   * sin esto, la barra superior seguiría mostrando el nombre viejo hasta
   * recargar la página. Si falla, se deja el perfil que había: un refresco
   * fallido no es motivo para cerrar la sesión.
   */
  async function refrescarPerfil() {
    if (!haySesion()) return
    usuario.value = await authApi.me().catch(() => usuario.value)
  }

  async function logout() {
    const at = getAccessToken()
    if (at) await authApi.logout(at).catch(() => undefined)
    limpiar()
  }

  function limpiar() {
    usuario.value = null
    clearTokens()
    // Vaciar la caché de TanStack Query al terminar la sesión NO es opcional.
    //
    // Ninguna clave lleva el id del usuario (`['dashboard']`, `['proyectos']`,
    // `['usuarios']`…), así que sin esto lo consultado por una persona queda
    // disponible para la siguiente que inicie sesión en la misma pestaña. Y con
    // `staleTime: 30_000` ese dato se considera **fresco**: TanStack lo pinta
    // de inmediato y puede ni siquiera repedirlo.
    //
    // Eso producía el síntoma reportado —el panel mostraba "Sin proyectos
    // todavía" y al volver aparecían— pero el problema de fondo es peor: en una
    // herramienta donde cada estudiante ve solo sus proyectos, es exponer datos
    // de una sesión en la siguiente.
    //
    // Lo mismo con las consultas a la IA en curso o terminadas (`lib/consultasIa.ts`): son sugerencias sobre los
    // datos de un proyecto, y viven fuera de TanStack.
    queryClient.clear()
    limpiarConsultasIa()
    limpiarBorradoresPoblacion()
  }

  const sesionExpiro = ref(false)

  /**
   * Termina la sesión **en esta pestaña** sin tocar los tokens (ya no están, o son de otra persona) y manda al login
   * vía App.vue. Si quedaron los tokens de otra cuenta, el guard del router la rehidrata y entra al panel con ella.
   */
  function terminarEnEstaPestana(mensaje: string) {
    usuario.value = null
    // La caché también se vacía acá: una sesión que termina así acaba igual que
    // una cerrada a mano, y este camino no pasa por `limpiar()`.
    queryClient.clear()
    limpiarConsultasIa()
    limpiarBorradoresPoblacion()
    sesionExpiro.value = true
    toastAdvertencia(mensaje, 'Sesión')
  }

  // Cuando el refresh falla de forma irrecuperable (interceptor de http.ts).
  // La redirección a /login la hace App.vue observando `sesionExpiro`.
  registrarOnSesionExpirada(() => terminarEnEstaPestana('Tu sesión expiró. Inicia sesión de nuevo.'))

  // Cuando otra pestaña cierra la sesión o entra con otra cuenta. Si solo renovó los tokens de la misma persona, nada.
  registrarOnCambioEnOtraPestana(() => {
    if (!usuario.value) return
    if (!haySesion()) {
      terminarEnEstaPestana('La sesión se cerró en otra pestaña.')
      return
    }
    const id = usuarioDelToken(getAccessToken())
    if (id !== null && id !== String(usuario.value.id)) {
      terminarEnEstaPestana('Se inició sesión con otra cuenta en otra pestaña.')
    }
  })

  function reconocerExpiracion() {
    sesionExpiro.value = false
  }

  return {
    usuario,
    cargandoPerfil,
    sesionExpiro,
    autenticado,
    esAdministrador,
    login,
    register,
    loginConGoogle,
    registrarConGoogle,
    restaurar,
    refrescarPerfil,
    logout,
    limpiar,
    reconocerExpiracion,
  }
})
