import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import {
  URL_SCRIPT_GOOGLE,
  clientIdGoogle,
  googleHabilitado,
  prepararGoogle,
  reiniciarGoogleParaTests,
  soltarGoogle,
  type GoogleId,
} from '@/lib/google'

/**
 * La carga de Google Identity Services y el reparto de la credencial.
 *
 * Dos cosas importan: que el script se pida **una sola vez y solo cuando hace falta**, y que GIS se inicialice **una
 * sola vez** aunque haya botones en varias pantallas (inicializarlo de nuevo deja una advertencia en la consola y solo
 * vale el último). La credencial le llega al botón que esté montado.
 */
type Inicializar = GoogleId['initialize']
type Configuracion = Parameters<Inicializar>[0]

function googleFalso() {
  const initialize = vi.fn<Inicializar>()
  const id: GoogleId = {
    initialize,
    renderButton: vi.fn<GoogleId['renderButton']>(),
    disableAutoSelect: vi.fn<() => void>(),
  }
  return { id, initialize, callback: () => (initialize.mock.calls[0]![0] as Configuracion).callback }
}

beforeEach(() => {
  reiniciarGoogleParaTests()
  delete window.google
  document.head.querySelectorAll(`script[src="${URL_SCRIPT_GOOGLE}"]`).forEach((s) => s.remove())
  vi.stubEnv('VITE_GOOGLE_CLIENT_ID', 'cliente.apps.googleusercontent.com')
})

afterEach(() => {
  vi.unstubAllEnvs()
})

describe('lib/google', () => {
  it('sin Client ID, Google queda deshabilitado', () => {
    vi.stubEnv('VITE_GOOGLE_CLIENT_ID', '  ')
    expect(clientIdGoogle()).toBe('')
    expect(googleHabilitado()).toBe(false)
  })

  it('con Client ID, se usa sin espacios', () => {
    vi.stubEnv('VITE_GOOGLE_CLIENT_ID', ' cliente.apps.googleusercontent.com ')
    expect(clientIdGoogle()).toBe('cliente.apps.googleusercontent.com')
    expect(googleHabilitado()).toBe(true)
  })

  it('carga el script de Google una sola vez, aunque lo pidan dos botones a la vez', async () => {
    const { id } = googleFalso()
    const a = prepararGoogle(() => {})
    const b = prepararGoogle(() => {})
    const scripts = document.head.querySelectorAll<HTMLScriptElement>(`script[src="${URL_SCRIPT_GOOGLE}"]`)
    expect(scripts).toHaveLength(1)

    window.google = { accounts: { id } }
    scripts[0]!.dispatchEvent(new Event('load'))
    await expect(a).resolves.toBe(id)
    await expect(b).resolves.toBe(id)
  })

  it('si el script no carga, falla y deja reintentar', async () => {
    const intento = prepararGoogle(() => {})
    document.head.querySelector(`script[src="${URL_SCRIPT_GOOGLE}"]`)!.dispatchEvent(new Event('error'))
    await expect(intento).rejects.toThrow('No se pudo cargar')
    expect(document.head.querySelector(`script[src="${URL_SCRIPT_GOOGLE}"]`)).toBeNull()

    void prepararGoogle(() => {})
    expect(document.head.querySelectorAll(`script[src="${URL_SCRIPT_GOOGLE}"]`)).toHaveLength(1)
  })

  it('inicializa GIS una sola vez, en ventana emergente y sin entrar solo', async () => {
    const { id, initialize } = googleFalso()
    window.google = { accounts: { id } }

    await prepararGoogle(() => {})
    await prepararGoogle(() => {})

    expect(initialize).toHaveBeenCalledTimes(1)
    expect(initialize.mock.calls[0]![0]).toMatchObject({
      client_id: 'cliente.apps.googleusercontent.com',
      ux_mode: 'popup',
      auto_select: false,
    })
  })

  it('la credencial le llega al último botón montado, y a ninguno si se soltó', async () => {
    const { id, callback } = googleFalso()
    window.google = { accounts: { id } }
    const login = vi.fn<(c: string) => void>()
    const perfil = vi.fn<(c: string) => void>()

    await prepararGoogle(login)
    await prepararGoogle(perfil)
    callback()({ credential: 'token-1' })
    expect(perfil).toHaveBeenCalledWith('token-1')
    expect(login).not.toHaveBeenCalled()

    // Soltar un botón que ya no es el actual no le quita la credencial al que sí lo es.
    soltarGoogle(login)
    callback()({ credential: 'token-2' })
    expect(perfil).toHaveBeenCalledWith('token-2')

    soltarGoogle(perfil)
    callback()({ credential: 'token-3' })
    expect(perfil).toHaveBeenCalledTimes(2)
  })
})
