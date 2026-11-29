import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { AxiosError, AxiosHeaders, type AxiosAdapter } from 'axios'
import { http, httpAuth, normalizarError, TIMEOUT_MS, TIMEOUT_ARCHIVOS_MS } from '@/api/http'
import * as session from '@/api/session'

/**
 * Cliente HTTP: renovación automática del token y normalización de errores.
 *
 * Es la pieza más delicada de la capa de red: si el refresh se rompe, la sesión
 * se cae a los 30 minutos (lo que dura el access token) en medio del trabajo del
 * usuario. Como el refresh del backend es **rotativo** (cada uso invalida el
 * anterior), un refresh de más equivale a quedarse afuera.
 */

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
  /**
   * El caso normal: al usuario se le venció el access token mientras trabajaba.
   * No debería enterarse — el interceptor renueva y repite la request original.
   * Se verifica además que se guarde el par NUEVO: como el refresh es rotativo,
   * quedarse con el viejo deja la sesión muerta en la siguiente renovación.
   */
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

  /**
   * Una pantalla suele lanzar varias requests a la vez (ej. el detalle de
   * proyecto pide datos + fases + miembros). Si el token venció, las tres
   * reciben 401 al mismo tiempo.
   *
   * Sin deduplicación se dispararían tres refresh: el primero rota el token, y
   * los otros dos usarían un refresh ya canjeado → 401 → sesión cerrada sin
   * motivo. Este test protege ese escenario.
   */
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

  /**
   * Cuando el refresh token también venció (7 días) ya no hay nada que hacer:
   * hay que avisar para que la app mande al login. Sin esto el usuario quedaría
   * mirando una pantalla que falla en silencio.
   */
  it('si el refresh falla, limpia la sesión y notifica', async () => {
    const notificar = vi.spyOn(session, 'notificarSesionExpirada')
    http.defaults.adapter = adaptadorFake([() => ({ status: 401, data: {} })]).adapter
    httpAuth.defaults.adapter = adaptadorFake([() => ({ status: 401, data: {} })]).adapter

    await expect(http.get('/protegido')).rejects.toBeDefined()
    expect(notificar).toHaveBeenCalledOnce()
  })

  /**
   * Revisión del 2026-11-29: cualquier falla del refresh cerraba la sesión, también un corte de red. Con el piloto
   * detrás de ngrok, un parpadeo del túnel justo al vencer el access token expulsaba al estudiante con tokens válidos.
   */
  it('si el refresh no llega al servidor, NO cierra la sesión ni borra los tokens', async () => {
    const notificar = vi.spyOn(session, 'notificarSesionExpirada')
    http.defaults.adapter = adaptadorFake([() => ({ status: 401, data: {} })]).adapter
    httpAuth.defaults.adapter = async (config) =>
      Promise.reject(Object.assign(new Error('Network Error'), { config, code: 'ERR_NETWORK', isAxiosError: true }))

    await expect(http.get('/protegido')).rejects.toBeDefined()
    expect(notificar).not.toHaveBeenCalled()
    expect(session.getRefreshToken()).toBe('rt-1')
  })

  it('un 500 del refresh tampoco cierra la sesión', async () => {
    const notificar = vi.spyOn(session, 'notificarSesionExpirada')
    http.defaults.adapter = adaptadorFake([() => ({ status: 401, data: {} })]).adapter
    httpAuth.defaults.adapter = adaptadorFake([() => ({ status: 500, data: {} })]).adapter

    await expect(http.get('/protegido')).rejects.toBeDefined()
    expect(notificar).not.toHaveBeenCalled()
    expect(session.haySesion()).toBe(true)
  })

  /**
   * Dos pestañas canjean el mismo refresh a la vez: el backend acepta el de la otra y a esta le responde 401. Como la
   * otra ya guardó el par nuevo en `localStorage`, la sesión sigue viva: se reintenta con él y no se borra nada.
   */
  it('si otra pestaña ganó el refresh, sigue con el par que ella guardó', async () => {
    const notificar = vi.spyOn(session, 'notificarSesionExpirada')
    const api = adaptadorFake([
      () => ({ status: 401, data: {} }),
      () => ({ status: 200, data: { ok: true } }),
    ])
    http.defaults.adapter = api.adapter
    httpAuth.defaults.adapter = adaptadorFake([
      () => {
        session.setTokens({ accessToken: 'de-la-otra', refreshToken: 'rt-otra' })
        return { status: 401, data: {} }
      },
    ]).adapter

    const res = await http.get('/algo')

    expect(res.data).toEqual({ ok: true })
    expect(notificar).not.toHaveBeenCalled()
    expect(session.getRefreshToken()).toBe('rt-otra')
  })

  /** Si el token ya se renovó mientras la petición viajaba, se repite con el vigente sin gastar otro refresh. */
  it('un 401 de una petición con el token viejo se repite con el vigente, sin refrescar', async () => {
    const autorizaciones: string[] = []
    let n = 0
    http.defaults.adapter = async (config) => {
      autorizaciones.push(String(AxiosHeaders.from(config.headers).get('Authorization')))
      if (n++ === 0) {
        session.setTokens({ accessToken: 'ya-renovado', refreshToken: 'rt-2' })
        return Promise.reject(
          Object.assign(new Error('401'), {
            config,
            response: { status: 401, data: {}, statusText: '', headers: {}, config },
            isAxiosError: true,
          }),
        )
      }
      return { data: { ok: true }, status: 200, statusText: '', headers: {}, config }
    }
    const refreshApi = adaptadorFake([() => ({ status: 200, data: { accessToken: 'x', refreshToken: 'y' } })])
    httpAuth.defaults.adapter = refreshApi.adapter

    const res = await http.get('/algo')

    expect(res.data).toEqual({ ok: true })
    expect(autorizaciones).toEqual(['Bearer viejo', 'Bearer ya-renovado'])
    expect(refreshApi.llamadas).toHaveLength(0)
  })
})

describe('normalizarError', () => {
  const cfg = { headers: new AxiosHeaders() }

  /**
   * El backend NO manda `ProblemDetail.errors` (el mapa campo→mensaje que uno
   * esperaría): mete todos los errores de validación concatenados dentro de
   * `detail`, separados por ";". Confirmado con llamadas reales, no supuesto.
   *
   * Este parseo es lo que permite pintar el error debajo del campo que
   * corresponde en vez de un toast genérico.
   */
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

  /**
   * Sin respuesta del servidor no hay `ProblemDetail` que mostrar. El caso más
   * común en desarrollo es tener el backend apagado, así que el mensaje lo dice
   * explícitamente en vez de un "Network Error" que no orienta a nadie.
   */
  it('da un mensaje claro ante error de red', () => {
    const err = new AxiosError('Network Error', 'ERR_NETWORK', cfg)
    expect(normalizarError(err).detail).toMatch(/no se pudo conectar/i)
  })

  /** «Estado del sistema» (V66): un 5xx trae la referencia, y el mensaje la dice para que el usuario la pueda dar. */
  it('en un 5xx, el mensaje lleva el código de referencia; en un 4xx no', () => {
    const respuesta = (status: number) =>
      new AxiosError('Request failed', 'ERR_BAD_RESPONSE', cfg, {}, {
        status,
        statusText: '',
        headers: {},
        config: cfg,
        data: { title: 'Error interno', detail: 'Ocurrió un error inesperado.', referencia: 'A7F3K2QD' },
      })
    const n = normalizarError(respuesta(500))
    expect(n.detail).toBe('Ocurrió un error inesperado. Código de referencia: A7F3K2QD.')
    expect(n.referencia).toBe('A7F3K2QD')
    expect(normalizarError(respuesta(409)).detail).toBe('Ocurrió un error inesperado.')
  })
})

describe('timeout', () => {
  /**
   * Axios **no trae timeout por defecto**: sin esto, una petición que nunca
   * responde deja el spinner girando para siempre y la única salida es
   * recargar. Es el motivo de que exista `TIMEOUT_MS`.
   */
  it('las dos instancias tienen un tope de espera', () => {
    expect(http.defaults.timeout).toBe(TIMEOUT_MS)
    expect(httpAuth.defaults.timeout).toBe(TIMEOUT_MS)
  })

  /** Holgado a propósito: el arranque en frío de Cloud Run tarda segundos. */
  it('el tope general es holgado, y el de archivos mucho mayor', () => {
    expect(TIMEOUT_MS).toBeGreaterThanOrEqual(20_000)
    expect(TIMEOUT_ARCHIVOS_MS).toBeGreaterThan(TIMEOUT_MS * 4)
  })

  /**
   * El `message` de axios es "timeout of 30000ms exceeded": en inglés y sin
   * decirle nada al usuario. Estos dos códigos son el mismo caso — uno lo usa
   * el navegador y el otro Node.
   */
  it.each(['ECONNABORTED', 'ETIMEDOUT'])('traduce el timeout %s a algo legible', (code) => {
    const e = new AxiosError('timeout of 30000ms exceeded', code)
    const n = normalizarError(e)
    expect(n.title).toBe('Sin respuesta')
    expect(n.detail).toMatch(/tardó demasiado/i)
    expect(n.detail).not.toMatch(/timeout/i)
  })

  /** Un error de red no es un timeout: cada uno dice lo suyo. */
  it('no confunde un timeout con una caída de red', () => {
    const n = normalizarError(new AxiosError('Network Error', 'ERR_NETWORK'))
    expect(n.detail).toMatch(/No se pudo conectar/i)
  })
})

describe('mensajes de error que ve el usuario', () => {
  /**
   * Por seguridad, lo que arma el cliente no dice cómo está armado el sistema:
   * nada de puertos, del nombre "backend" ni del texto crudo de axios. Antes el
   * error de red decía "¿El backend está corriendo en :8080?", que le cuenta a
   * cualquiera que la API es un servicio aparte y en qué puerto escucha.
   */
  const INTERNOS = /8080|backend|localhost|axios|Request failed|Network Error|timeout of/i
  const cfg = { headers: new AxiosHeaders() }

  const casos: [string, AxiosError][] = [
    ['caída de red', new AxiosError('Network Error', 'ERR_NETWORK')],
    ['timeout', new AxiosError('timeout of 30000ms exceeded', 'ECONNABORTED')],
    [
      'error sin ProblemDetail (ej. un 502 de un proxy)',
      new AxiosError('Request failed with status code 502', 'ERR_BAD_RESPONSE', cfg, {}, {
        status: 502,
        statusText: '',
        headers: {},
        config: cfg,
        data: '<html>Bad Gateway</html>',
      }),
    ],
  ]

  it.each(casos)('%s: el mensaje no expone detalles internos', (_nombre, error) => {
    const n = normalizarError(error)
    expect(n.detail).not.toMatch(INTERNOS)
    expect(n.detail.length).toBeGreaterThan(0)
  })

  /** Genérico no quiere decir inútil: tiene que decirle qué hacer. */
  it('la caída de red sugiere reintentar', () => {
    const n = normalizarError(new AxiosError('Network Error', 'ERR_NETWORK'))
    expect(n.detail).toMatch(/inténtalo de nuevo/i)
  })

  /**
   * Lo que manda el servidor en su ProblemDetail se respeta tal cual: el
   * filtro es solo para los textos que arma el cliente.
   */
  it('el detail del servidor no se reemplaza', () => {
    const err = new AxiosError('Request failed', 'ERR_BAD_REQUEST', cfg, {}, {
      status: 409,
      statusText: '',
      headers: {},
      config: cfg,
      data: { title: 'Conflicto', detail: 'El usuario ya es miembro' },
    })
    expect(normalizarError(err).detail).toBe('El usuario ya es miembro')
  })
})
