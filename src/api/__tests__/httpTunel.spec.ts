import { afterEach, describe, expect, it, vi } from 'vitest'

/**
 * La cabecera para el túnel de ngrok (prueba piloto del 2026-10-19): sin ella, el plan gratuito contesta a los
 * navegadores con una página de aviso en lugar de la API. Va solo cuando el backend está detrás de ngrok.
 */
const cargar = async (base: string) => {
  vi.resetModules()
  vi.stubEnv('VITE_API_BASE_URL', base)
  return import('@/api/http')
}

afterEach(() => {
  vi.unstubAllEnvs()
})

describe('cabecera del túnel', () => {
  it('con el backend detrás de ngrok, la llevan los dos clientes', async () => {
    const m = await cargar('https://ounce-visor-disprove.ngrok-free.dev/api/v1')
    expect(m.CABECERAS_DEL_TUNEL).toEqual({ 'ngrok-skip-browser-warning': '1' })
    expect(m.http.defaults.headers['ngrok-skip-browser-warning']).toBe('1')
    expect(m.httpAuth.defaults.headers['ngrok-skip-browser-warning']).toBe('1')
  })

  it('con cualquier otro backend, no', async () => {
    for (const base of ['http://localhost:8080/api/v1', '/api/v1', 'https://api.ejemplo.com/ngrok/api/v1']) {
      const m = await cargar(base)
      expect(m.CABECERAS_DEL_TUNEL).toEqual({})
    }
  })
})
