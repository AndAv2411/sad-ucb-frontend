import { beforeEach, describe, expect, it, vi } from 'vitest'
import { AxiosError, AxiosHeaders } from 'axios'
import { createPinia, setActivePinia } from 'pinia'
import { useAuthStore } from '@/stores/auth'
import * as authApi from '@/api/auth'
import * as session from '@/api/session'
import type { UsuarioActual } from '@/api/auth'
import { queryClient } from '@/lib/query'

/**
 * Store de sesión y perfil.
 *
 * Se mockea `@/api/auth` entero: acá se prueba la coreografía del store (en qué
 * orden llama a qué, qué deja en el estado), no que el backend responda. Los
 * contratos de la API se prueban en `api/__tests__/`.
 */
vi.mock('@/api/auth')

const USUARIO: UsuarioActual = {
  id: 7,
  nombre: 'Ana',
  email: 'ana@ucb.edu.bo',
  rolSistema: 'USUARIO',
  activo: true,
  passwordTemporal: false,
  tienePassword: true,
  vinculadoConGoogle: false,
}
const TOKENS = { accessToken: 'acc', refreshToken: 'ref', tokenType: 'Bearer' }

/**
 * Un error **con respuesta del servidor**, que es lo que distingue "la sesión
 * no vale" de "no pude preguntar". Un `new Error()` pelado no sirve para esto:
 * no lleva status, así que se parece más a un corte de red que a un 401.
 */
function respuesta(status: number): AxiosError {
  const e = new AxiosError('fallo', String(status))
  e.response = {
    status,
    data: { status, title: 'Error', detail: 'error' },
    statusText: '',
    headers: {},
    config: { headers: new AxiosHeaders() },
  }
  return e
}
const error401 = () => respuesta(401)

beforeEach(() => {
  setActivePinia(createPinia())
  localStorage.clear()
  vi.mocked(authApi.login).mockResolvedValue(TOKENS)
  vi.mocked(authApi.refresh).mockResolvedValue(TOKENS)
  vi.mocked(authApi.register).mockResolvedValue(USUARIO)
  vi.mocked(authApi.me).mockResolvedValue(USUARIO)
  vi.mocked(authApi.logout).mockResolvedValue(undefined)
})

describe('stores/auth', () => {
  /**
   * `POST /auth/login` devuelve SOLO los tokens, sin el usuario — por eso hace
   * falta el `GET /auth/me` extra. Si alguien "optimiza" quitándolo, la app
   * queda logueada pero sin saber quién es el usuario ni su rol.
   */
  it('login guarda los tokens y carga el perfil con /me', async () => {
    const store = useAuthStore()
    await store.login('ana@ucb.edu.bo', 'secreta12')

    expect(session.getAccessToken()).toBe('acc')
    expect(authApi.me).toHaveBeenCalledOnce()
    expect(store.usuario).toEqual(USUARIO)
  })

  /**
   * Test de REGRESIÓN de un bug real: `autenticado` era
   * `computed(() => haySesion() && usuario.value !== null)`. Como `haySesion()`
   * lee `localStorage` (no es reactivo) y devolvía `false` en la primera
   * evaluación, el `&&` cortaba antes de leer `usuario.value` — la única
   * dependencia reactiva. Vue nunca registraba esa dependencia y el computed no
   * se recalculaba jamás: uno se logueaba y la app seguía creyendo que no.
   *
   * Se arregló invirtiendo el orden de los operandos. Leer `store.autenticado`
   * ANTES del login es parte del test: sin esa primera lectura el computed no
   * se evalúa y el bug no se reproduce.
   */
  it('`autenticado` pasa a true al iniciar sesión (regresión: computed reactivo)', async () => {
    const store = useAuthStore()
    // Se lee antes de loguear: el computed queda evaluado en false.
    expect(store.autenticado).toBe(false)

    await store.login('ana@ucb.edu.bo', 'secreta12')

    // Debe recalcularse — el bug era que haySesion() (no reactivo) cortaba el &&.
    expect(store.autenticado).toBe(true)
  })

  /**
   * `POST /auth/register` devuelve un `UsuarioResponse`, no tokens: registrarse
   * NO deja la sesión iniciada. El store compensa haciendo `login()` con las
   * mismas credenciales, para que el usuario no tenga que escribirlas dos veces.
   */
  it('register NO auto-loguea: llama a register y luego a login', async () => {
    const store = useAuthStore()
    await store.register('Ana', 'ana@ucb.edu.bo', 'secreta12')

    expect(authApi.register).toHaveBeenCalledWith({
      nombre: 'Ana',
      email: 'ana@ucb.edu.bo',
      password: 'secreta12',
    })
    expect(authApi.login).toHaveBeenCalledOnce()
    expect(store.autenticado).toBe(true)
  })

  /**
   * `esAdministrador` es el rol de SISTEMA, el que decide si se ve el menú de
   * Usuarios. Ojo: no confundir con el rol de PROYECTO (gerente/senior/...),
   * que es dinámico y vive en `usePermisos`.
   */
  it('esAdministrador refleja el rol de sistema', async () => {
    vi.mocked(authApi.me).mockResolvedValueOnce({ ...USUARIO, rolSistema: 'ADMINISTRADOR' })
    const store = useAuthStore()
    await store.login('admin@ucb.edu.bo', 'admin123')
    expect(store.esAdministrador).toBe(true)
  })

  /**
   * Cerrar sesión no es solo borrar el `localStorage`: hay que avisarle al
   * backend para que revoque el token. El endpoint revoca el **access token**
   * que llega en el header; este test fijaba antes el refresh token, que es lo
   * que se mandaba y el backend rechazaba con 401 (ver `api/auth.ts`).
   */
  it('logout revoca el access token y limpia la sesión', async () => {
    const store = useAuthStore()
    await store.login('ana@ucb.edu.bo', 'secreta12')

    await store.logout()

    expect(authApi.logout).toHaveBeenCalledWith('acc')
    expect(store.usuario).toBeNull()
    expect(session.haySesion()).toBe(false)
  })

  /**
   * Al recargar la página (F5) el store arranca vacío pero los tokens siguen en
   * `localStorage`. `restaurar()` es lo que evita que una recarga te expulse al
   * login; lo llama el guard del router antes de resolver la primera ruta.
   */
  it('restaurar rehidrata el perfil si hay tokens pero no usuario', async () => {
    session.setTokens({ accessToken: 'acc', refreshToken: 'ref' })
    const store = useAuthStore()
    expect(store.usuario).toBeNull()

    await store.restaurar()

    expect(store.usuario).toEqual(USUARIO)
  })

  /**
   * El otro lado de la moneda: si los tokens guardados ya no sirven (vencidos,
   * revocados, o el usuario fue desactivado), hay que descartarlos en vez de
   * dejar la app intentando con credenciales muertas en cada request.
   */
  it('restaurar limpia la sesión si el servidor la rechaza con 401', async () => {
    session.setTokens({ accessToken: 'x', refreshToken: 'y' })
    vi.mocked(authApi.me).mockRejectedValueOnce(error401())
    const store = useAuthStore()

    await store.restaurar()

    expect(store.usuario).toBeNull()
    expect(session.haySesion()).toBe(false)
  })

  /**
   * **Y el caso que antes se trataba igual y no lo es.**
   *
   * Si `/me` no contesta —backend apagado, corte de red, un 500— eso no dice
   * nada sobre la sesión: los tokens siguen valiendo. Borrarlos expulsaba al
   * usuario al login y le hacía volver a entrar cuando el servidor revivía,
   * sin ningún motivo. Verificado en el navegador el 2026-09-09 cortando la
   * API: la aplicación se iba al login sola.
   */
  it('restaurar NO cierra la sesión si el servidor no contesta', async () => {
    session.setTokens({ accessToken: 'x', refreshToken: 'y' })
    vi.mocked(authApi.me).mockRejectedValueOnce(new AxiosError('Network Error', 'ERR_NETWORK'))
    const store = useAuthStore()

    await store.restaurar()

    expect(session.haySesion(), 'los tokens siguen siendo válidos').toBe(true)
  })

  it('restaurar tampoco cierra la sesión ante un 500', async () => {
    session.setTokens({ accessToken: 'x', refreshToken: 'y' })
    vi.mocked(authApi.me).mockRejectedValueOnce(respuesta(500))
    const store = useAuthStore()

    await store.restaurar()

    expect(session.haySesion()).toBe(true)
  })

  /**
   * Expiración disparada desde el interceptor de axios (no desde un click).
   * El store levanta la bandera `sesionExpiro`; `App.vue` la observa y redirige
   * al login guardando la ruta actual en `?redirect=`.
   */
  it('la expiración de sesión limpia el usuario y marca sesionExpiro', async () => {
    const store = useAuthStore()
    await store.login('ana@ucb.edu.bo', 'secreta12')

    session.notificarSesionExpirada()

    expect(store.usuario).toBeNull()
    expect(store.sesionExpiro).toBe(true)
  })
})

/**
 * Otras pestañas (revisión del 2026-11-29). Los tokens se comparten por `localStorage`, el perfil y la caché no: si en
 * otra pestaña se cerraba la sesión y entraba otra persona, esta seguía mostrando los datos de la primera.
 */
describe('stores/auth — otras pestañas', () => {
  /** Un JWT con solo lo que se lee: el `sub` (la firma no se verifica en el cliente). */
  const jwt = (sub: string) =>
    `e30.${btoa(JSON.stringify({ sub })).replace(/=+$/, '').replace(/\+/g, '-').replace(/\//g, '_')}.firma`
  const avisarCambio = (key: string | null) => window.dispatchEvent(new StorageEvent('storage', { key }))

  it('si otra pestaña cierra la sesión, esta también la termina', async () => {
    vi.mocked(authApi.login).mockResolvedValueOnce({ ...TOKENS, accessToken: jwt('7') })
    const store = useAuthStore()
    await store.login('ana@ucb.edu.bo', 'secreta12')
    queryClient.setQueryData(['dashboard'], { de: 'Ana' })

    session.clearTokens()
    avisarCambio('sad_ucb.access_token')

    expect(store.usuario).toBeNull()
    expect(store.sesionExpiro).toBe(true)
    expect(queryClient.getQueryData(['dashboard'])).toBeUndefined()
  })

  it('si otra pestaña entra con otra cuenta, esta deja la de antes', async () => {
    vi.mocked(authApi.login).mockResolvedValueOnce({ ...TOKENS, accessToken: jwt('7') })
    const store = useAuthStore()
    await store.login('ana@ucb.edu.bo', 'secreta12')

    session.setTokens({ accessToken: jwt('8'), refreshToken: 'ref-de-otra' })
    avisarCambio('sad_ucb.access_token')

    expect(store.usuario).toBeNull()
    expect(store.sesionExpiro).toBe(true)
    expect(session.haySesion(), 'los tokens de la otra cuenta quedan').toBe(true)
  })

  it('si otra pestaña solo renovó los tokens de la misma persona, no pasa nada', async () => {
    vi.mocked(authApi.login).mockResolvedValueOnce({ ...TOKENS, accessToken: jwt('7') })
    const store = useAuthStore()
    await store.login('ana@ucb.edu.bo', 'secreta12')

    session.setTokens({ accessToken: jwt('7'), refreshToken: 'ref-2' })
    avisarCambio('sad_ucb.access_token')

    expect(store.usuario).toEqual(USUARIO)
    expect(store.sesionExpiro).toBe(false)
  })

  it('ignora los cambios de otras claves', async () => {
    const store = useAuthStore()
    await store.login('ana@ucb.edu.bo', 'secreta12')

    session.clearTokens()
    avisarCambio('sad_ucb.tema')

    expect(store.usuario).toEqual(USUARIO)
  })
})

/**
 * Vaciado de la caché de consultas al cambiar de sesión.
 *
 * Es una regresión reportada por el usuario: tras iniciar sesión, el panel
 * mostró "Sin proyectos todavía" y al volver aparecían. La causa no era el
 * indicador de carga —`QueryState` ya lo maneja— sino que **la caché sobrevivía
 * al cambio de sesión**: ninguna clave lleva el id del usuario, y con
 * `staleTime: 30_000` TanStack pintaba el dato viejo como si fuera fresco.
 *
 * El síntoma era cosmético; el fondo no: en una herramienta donde cada
 * estudiante ve solo sus proyectos, es exponer datos de una sesión en la
 * siguiente.
 */
describe('caché de consultas y sesión', () => {
  it('se vacía al cerrar sesión', async () => {
    const store = useAuthStore()
    vi.mocked(authApi.me).mockResolvedValueOnce(USUARIO)
    await store.login('ana@ucb.edu.bo', 'clave12345')

    queryClient.setQueryData(['dashboard'], { proyectosRecientes: [{ id: 1 }] })
    await store.logout()

    expect(queryClient.getQueryData(['dashboard'])).toBeUndefined()
  })

  /** Segunda barrera: entrar también vacía lo que hubiera quedado de antes. */
  it('se vacía al iniciar sesión', async () => {
    const store = useAuthStore()
    queryClient.setQueryData(['proyectos'], [{ id: 99, nombre: 'De otra sesión' }])

    vi.mocked(authApi.me).mockResolvedValueOnce(USUARIO)
    await store.login('ana@ucb.edu.bo', 'clave12345')

    expect(queryClient.getQueryData(['proyectos'])).toBeUndefined()
  })
})

/**
 * Entrar con Google (2026-09-30). Lo delicado es el caso sin cuenta: **no** se crea sola, vuelve `sin-cuenta` con lo
 * necesario para preguntar, y sin dejar ninguna sesión a medias.
 */
describe('stores/auth — Google', () => {
  function problema(status: number, data: Record<string, unknown>): AxiosError {
    const e = new AxiosError('fallo', String(status))
    e.response = { status, data, statusText: '', headers: {}, config: { headers: new AxiosHeaders() } }
    return e
  }

  it('con cuenta, entra: guarda los tokens y carga el perfil', async () => {
    vi.mocked(authApi.loginConGoogle).mockResolvedValue(TOKENS)
    const store = useAuthStore()

    await expect(store.loginConGoogle('id-token')).resolves.toEqual({ estado: 'dentro' })

    expect(authApi.loginConGoogle).toHaveBeenCalledWith('id-token')
    expect(session.getAccessToken()).toBe('acc')
    expect(store.usuario).toEqual(USUARIO)
  })

  it('sin cuenta, devuelve lo necesario para preguntar y no deja sesión', async () => {
    vi.mocked(authApi.loginConGoogle).mockRejectedValue(
      problema(404, {
        status: 404,
        title: 'Cuenta no registrada',
        detail: 'No hay una cuenta de SAD-UCB para ana@gmail.com.',
        email: 'ana@gmail.com',
        nombre: 'Ana Pérez',
      }),
    )
    const store = useAuthStore()

    await expect(store.loginConGoogle('id-token')).resolves.toEqual({
      estado: 'sin-cuenta',
      pendiente: { credential: 'id-token', email: 'ana@gmail.com', nombre: 'Ana Pérez' },
    })
    expect(session.haySesion()).toBe(false)
    expect(store.usuario).toBeNull()
    expect(authApi.me).not.toHaveBeenCalled()
  })

  // Cualquier otro error (token inválido, cuenta existente, Google caído) sube tal cual para mostrarlo.
  it('los demás errores se propagan', async () => {
    const error = problema(409, { status: 409, title: 'Cuenta existente', detail: 'Ya hay una cuenta…' })
    vi.mocked(authApi.loginConGoogle).mockRejectedValue(error)

    await expect(useAuthStore().loginConGoogle('id-token')).rejects.toBe(error)
    expect(session.haySesion()).toBe(false)
  })

  it('crear la cuenta deja la sesión iniciada con los tokens que devuelve el backend', async () => {
    vi.mocked(authApi.registrarConGoogle).mockResolvedValue(TOKENS)
    const store = useAuthStore()

    await store.registrarConGoogle('id-token', 'Ana Pérez')

    expect(authApi.registrarConGoogle).toHaveBeenCalledWith('id-token', 'Ana Pérez')
    expect(session.getAccessToken()).toBe('acc')
    expect(store.autenticado).toBe(true)
  })
})
