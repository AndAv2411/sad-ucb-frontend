import { ref, computed } from 'vue'
import { defineStore } from 'pinia'
import * as authApi from '@/api/auth'
import type { UsuarioActual } from '@/api/auth'
import {
  clearTokens,
  getRefreshToken,
  haySesion,
  registrarOnSesionExpirada,
  setTokens,
} from '@/api/session'
import { toastAdvertencia } from '@/lib/toast'

export const useAuthStore = defineStore('auth', () => {
  const usuario = ref<UsuarioActual | null>(null)
  const cargandoPerfil = ref(false)

  // `usuario.value` primero: es la única dependencia reactiva (haySesion() lee
  // localStorage, que no lo es). Si evaluara haySesion() primero y diera false,
  // el `&&` cortaría antes de leer `usuario.value` y el computed nunca se
  // recalcularía al iniciar sesión.
  const autenticado = computed(() => usuario.value !== null && haySesion())
  const esSuperadmin = computed(() => usuario.value?.rolSistema === 'SUPERADMIN')

  /** Guarda el par de tokens y carga el perfil (/auth/login no devuelve el usuario). */
  async function establecerSesion(tokens: authApi.TokenResponse) {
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

  /** Rehidrata el perfil al recargar la pagina si hay tokens guardados. */
  async function restaurar() {
    if (!haySesion() || usuario.value) return
    cargandoPerfil.value = true
    try {
      usuario.value = await authApi.me()
    } catch {
      limpiar()
    } finally {
      cargandoPerfil.value = false
    }
  }

  async function logout() {
    const rt = getRefreshToken()
    if (rt) await authApi.logout(rt).catch(() => undefined)
    limpiar()
  }

  function limpiar() {
    usuario.value = null
    clearTokens()
  }

  const sesionExpiro = ref(false)

  // Cuando el refresh falla de forma irrecuperable (interceptor de http.ts).
  // La redirección a /login la hace App.vue observando `autenticado`.
  registrarOnSesionExpirada(() => {
    usuario.value = null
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
    esSuperadmin,
    login,
    register,
    restaurar,
    logout,
    limpiar,
    reconocerExpiracion,
  }
})
