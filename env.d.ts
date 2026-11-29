/// <reference types="vite/client" />

interface ImportMetaEnv {
  /** Base URL de la API del backend. Ej: http://localhost:8080/api/v1 */
  readonly VITE_API_BASE_URL: string
  /** Origen del backend para el proxy de desarrollo de Vite (opcional). */
  readonly VITE_BACKEND_ORIGIN?: string
  /** Client ID de Google para "Continuar con Google". Vacío = el botón no aparece. */
  readonly VITE_GOOGLE_CLIENT_ID?: string
  /** El editor de flujogramas de la 3.2 (draw.io en su contenedor); sin la variable, http://localhost:8090. */
  readonly VITE_DRAWIO_URL?: string
  /** Dominios de correo con que se crea una cuenta, separados por coma; sin la variable, ucb.edu.bo; vacía, cualquiera. */
  readonly VITE_DOMINIOS_REGISTRO?: string
  /** `false` oculta los botones de sugerencias de la IA (despliegues sin IA, como la prueba piloto); sin la variable, se muestran. */
  readonly VITE_IA_HABILITADA?: string
  /** `true` vuelve a ofrecer el registro con correo y contraseña (2026-11-29); sin la variable, las cuentas nuevas son con Google. */
  readonly VITE_REGISTRO_CON_PASSWORD?: string
}

interface ImportMeta {
  readonly env: ImportMetaEnv
}
