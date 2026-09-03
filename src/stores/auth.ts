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

export const useAuthStore = defineStore('auth', () => {
  const usuario = ref<UsuarioActual | null>(null)
  const cargandoPerfil = ref(false)

  const autenticado = computed(() => haySesion() && usuario.value !== null)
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

  // Cuando el refresh falla de forma irrecuperable (interceptor de http.ts).
  registrarOnSesionExpirada(() => {
    usuario.value = null
  })

  return {
    usuario,
    cargandoPerfil,
    autenticado,
    esSuperadmin,
    login,
    register,
    restaurar,
    logout,
    limpiar,
  }
})
