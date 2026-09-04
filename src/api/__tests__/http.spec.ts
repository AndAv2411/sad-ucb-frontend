import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { AxiosError, AxiosHeaders, type AxiosAdapter } from 'axios'
import { http, httpAuth, normalizarError } from '@/api/http'
import * as session from '@/api/session'

/** Adaptador de axios de mentira, controlado por una cola de respuestas. */
function adaptadorFake(respuestas: Array<(url: string) => unknown>): {
  adapter: AxiosAdapter
  llamadas: string[]
} {
  const llamadas: string[] = []
  let i = 0
  const adapter: AxiosAdapter = async (config) => {
    const url = (config.baseURL ?? '') + (config.url ?? '')
    llamadas.push(url)
    const fn = respuestas[Math.min(i++, respuestas.length - 1)]!
    const r = fn(url) as { status: number; data: unknown }
    const res = {
      data: r.data,
      status: r.status,
      statusText: '',
      headers: {},
      config,
    }
    if (r.status >= 400)
      return Promise.reject(
        Object.assign(new Error('req fail'), { config, response: res, isAxiosError: true }),
      )
    return res
  }
  return { adapter, llamadas }
}

beforeEach(() => {
  localStorage.clear()
  session.setTokens({ accessToken: 'viejo', refreshToken: 'rt-1' })
})

afterEach(() => {
  http.defaults.adapter = undefined
  httpAuth.defaults.adapter = undefined
  vi.restoreAllMocks()
})

describe('interceptor de refresh', () => {
  it('ante un 401 refresca una vez y reintenta la request original', async () => {
    const api = adaptadorFake([
      () => ({ status: 401, data: { title: 'expira' } }), // primera: 401
      () => ({ status: 200, data: { ok: true } }), // reintento: 200
    ])
    http.defaults.adapter = api.adapter
    httpAuth.defaults.adapter = adaptadorFake([
      () => ({ status: 200, data: { accessToken: 'nuevo', refreshToken: 'rt-2' } }),
    ]).adapter

    const res = await http.get('/algo')

    expect(res.data).toEqual({ ok: true })
    expect(session.getAccessToken()).toBe('nuevo')
    expect(session.getRefreshToken()).toBe('rt-2')
    expect(api.llamadas.filter((u) => u.includes('/algo'))).toHaveLength(2)
  })

  it('varios 401 concurrentes disparan un solo refresh', async () => {
    http.defaults.adapter = adaptadorFake([
      () => ({ status: 401, data: {} }),
      () => ({ status: 401, data: {} }),
      () => ({ status: 401, data: {} }),
      () => ({ status: 200, data: 1 }),
    ]).adapter
    const refreshApi = adaptadorFake([
      () => ({ status: 200, data: { accessToken: 'nuevo', refreshToken: 'rt-2' } }),
    ])
    httpAuth.defaults.adapter = refreshApi.adapter

    await Promise.all([http.get('/a'), http.get('/b'), http.get('/c')])

    expect(refreshApi.llamadas.filter((u) => u.includes('/auth/refresh'))).toHaveLength(1)
  })

  it('si el refresh falla, limpia la sesión y notifica', async () => {
    const notificar = vi.spyOn(session, 'notificarSesionExpirada')
    http.defaults.adapter = adaptadorFake([() => ({ status: 401, data: {} })]).adapter
    httpAuth.defaults.adapter = adaptadorFake([() => ({ status: 401, data: {} })]).adapter

    await expect(http.get('/protegido')).rejects.toBeDefined()
    expect(notificar).toHaveBeenCalledOnce()
  })
})

describe('normalizarError', () => {
  const cfg = { headers: new AxiosHeaders() }

  it('parsea los errores de validación concatenados en detail (400)', () => {
    const err = new AxiosError(
      'Request failed',
      'ERR_BAD_REQUEST',
      cfg,
      {},
      {
        status: 400,
        statusText: '',
        headers: {},
        config: cfg,
        data: { title: 'Error de validación', detail: 'password: mínimo 8; email: inválido' },
      },
    )
    const n = normalizarError(err)
    expect(n.status).toBe(400)
    expect(n.errores).toEqual({ password: 'mínimo 8', email: 'inválido' })
  })

  it('da un mensaje claro ante error de red', () => {
    const err = new AxiosError('Network Error', 'ERR_NETWORK', cfg)
    expect(normalizarError(err).detail).toMatch(/no se pudo conectar/i)
  })
})
