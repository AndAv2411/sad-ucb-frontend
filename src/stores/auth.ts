import { ref, computed } from 'vue'
import { defineStore } from 'pinia'
import * as authApi from '@/api/auth'
import type { UsuarioActual } from '@/api/auth'
import {
  clearTokens,
  getAccessToken,
  haySesion,
  registrarOnSesionExpirada,
  setTokens,
} from '@/api/session'
import { toastAdvertencia } from '@/lib/toast'
import { sesionRechazada } from '@/lib/errores'
import { queryClient } from '@/lib/query'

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
    queryClient.clear()
  }

  const sesionExpiro = ref(false)

  // Cuando el refresh falla de forma irrecuperable (interceptor de http.ts).
  // La redirección a /login la hace App.vue observando `autenticado`.
  registrarOnSesionExpirada(() => {
    usuario.value = null
    // La caché también se vacía acá: una sesión que expira termina igual que
    // una cerrada a mano, y este camino no pasa por `limpiar()`.
    queryClient.clear()
    sesionExpiro.value = true
    toastAdvertencia('Tu sesión expiró. Inicia sesión de nuevo.', 'Sesión')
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
    restaurar,
    refrescarPerfil,
    logout,
    limpiar,
    reconocerExpiracion,
  }
})
