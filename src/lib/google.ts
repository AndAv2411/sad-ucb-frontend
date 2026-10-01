/**
 * "Continuar con Google" con Google Identity Services (GIS).
 *
 * El botón lo dibuja Google (es su marca y no se imita), y al pulsarlo abre una ventana emergente donde la persona elige
 * su cuenta. Lo que vuelve es un **ID token** (`credential`): un JWT firmado por Google que dice quién es. El frontend no
 * lo abre ni lo valida —eso lo hace el backend contra las claves de Google— y solo lo reenvía a `/auth/google`.
 *
 * El script de Google se carga **una sola vez y solo cuando hace falta** (al montar un botón), no en `index.html`: quien
 * entra con contraseña no descarga nada de Google.
 */

export interface RespuestaCredencial {
  credential: string
}

interface ConfiguracionId {
  client_id: string
  callback: (respuesta: RespuestaCredencial) => void
  ux_mode?: 'popup' | 'redirect'
  auto_select?: boolean
  context?: 'signin' | 'signup' | 'use'
}

export interface ConfiguracionBoton {
  type?: 'standard' | 'icon'
  theme?: 'outline' | 'filled_blue' | 'filled_black'
  size?: 'large' | 'medium' | 'small'
  text?: 'signin_with' | 'signup_with' | 'continue_with' | 'signin'
  shape?: 'rectangular' | 'pill' | 'circle' | 'square'
  logo_alignment?: 'left' | 'center'
  width?: number
  locale?: string
}

export interface GoogleId {
  initialize(configuracion: ConfiguracionId): void
  renderButton(elemento: HTMLElement, opciones: ConfiguracionBoton): void
  disableAutoSelect(): void
}

declare global {
  interface Window {
    google?: { accounts?: { id?: GoogleId } }
  }
}

export const URL_SCRIPT_GOOGLE = 'https://accounts.google.com/gsi/client'

/** El Client ID público de la consola de Google. Se lee al llamar, no al importar, para que los tests puedan cambiarlo. */
export function clientIdGoogle(): string {
  return (import.meta.env.VITE_GOOGLE_CLIENT_ID ?? '').trim()
}

/** Sin Client ID no hay botón: se entra solo con contraseña. */
export function googleHabilitado(): boolean {
  return clientIdGoogle() !== ''
}

let carga: Promise<GoogleId> | null = null

function cargarScript(): Promise<GoogleId> {
  const yaCargado = window.google?.accounts?.id
  if (yaCargado) return Promise.resolve(yaCargado)
  carga ??= new Promise<GoogleId>((resolve, reject) => {
    const script = document.createElement('script')
    script.src = URL_SCRIPT_GOOGLE
    script.async = true
    script.onload = () => {
      const id = window.google?.accounts?.id
      if (id) resolve(id)
      else reject(new Error('El script de Google cargó sin la API de identidad'))
    }
    script.onerror = () => {
      // Sin red o bloqueado: se olvida el intento para que el próximo botón pueda reintentar.
      carga = null
      script.remove()
      reject(new Error('No se pudo cargar el script de Google'))
    }
    document.head.appendChild(script)
  })
  return carga
}

/*
 * GIS se inicializa **una vez por página**: llamar a `initialize` de nuevo deja una advertencia en la consola y solo vale
 * la última. Como hay botones en varias pantallas (login, registro, perfil), se inicializa una vez con un callback que
 * reparte la credencial al botón que esté montado en ese momento.
 */
let inicializado = false
let manejadorActual: ((credencial: string) => void) | null = null

/** Carga GIS si hace falta y deja a `manejador` como destinatario de la próxima credencial. */
export async function prepararGoogle(manejador: (credencial: string) => void): Promise<GoogleId> {
  const id = await cargarScript()
  if (!inicializado) {
    id.initialize({
      client_id: clientIdGoogle(),
      callback: (respuesta) => manejadorActual?.(respuesta.credential),
      ux_mode: 'popup',
      // Nunca entrar solo: elegir la cuenta es justamente lo que evita entrar con la equivocada.
      auto_select: false,
    })
    inicializado = true
  }
  manejadorActual = manejador
  return id
}

/** Al desmontar un botón: deja de recibir credenciales, salvo que otro ya haya tomado el relevo. */
export function soltarGoogle(manejador: (credencial: string) => void): void {
  if (manejadorActual === manejador) manejadorActual = null
}

/** Solo para los tests: vuelve al estado de una página recién cargada. */
export function reiniciarGoogleParaTests(): void {
  carga = null
  inicializado = false
  manejadorActual = null
}
