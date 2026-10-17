import { describe, expect, it, vi } from 'vitest'

/**
 * Cliente de gestión de usuarios (Figura 27, solo ADMINISTRADOR).
 *
 * Fija ruta, método y body de cada request. Importa especialmente el `PUT`:
 * el backend reemplaza los cuatro campos juntos (no hay PATCH parcial), así
 * que omitir uno lo borraría en vez de dejarlo como estaba.
 */
type Respuesta = Promise<{ data: unknown }>

const get = vi.fn<(url: string, config?: unknown) => Respuesta>()
const post = vi.fn<(url: string, body?: unknown) => Respuesta>()
const put = vi.fn<(url: string, body?: unknown) => Respuesta>()
const del = vi.fn<(url: string) => Respuesta>()

vi.mock('@/api/http', () => ({
  http: {
    get: (...a: [string, unknown?]) => get(...a),
    post: (...a: [string, unknown?]) => post(...a),
    put: (...a: [string, unknown?]) => put(...a),
    delete: (...a: [string]) => del(...a),
  },
}))

const { listarUsuarios, crearUsuario, actualizarUsuario, desactivarUsuario, resetearPassword } =
  await import('@/api/usuarios')

describe('api/usuarios', () => {
  /** Paginación server-side: los parámetros van como query, no en el body. */
  it('listarUsuarios pasa page y size como query params', async () => {
    get.mockResolvedValue({ data: { content: [], page: {} } })
    await listarUsuarios({ page: 2, size: 10 })

    const [url, config] = get.mock.calls[0]!
    expect(url).toBe('/usuarios')
    expect((config as { params: unknown }).params).toEqual({ page: 2, size: 10 })
  })

  describe('filtros de búsqueda', () => {
    const params = () => (get.mock.calls[0]![1] as { params: Record<string, unknown> }).params

    it('manda q y activo junto con la paginación', async () => {
      get.mockResolvedValue({ data: { content: [], page: {} } })
      await listarUsuarios({ page: 0, size: 10, q: 'perez', activo: true })
      expect(params()).toEqual({ page: 0, size: 10, q: 'perez', activo: true })
    })

    /**
     * EL CASO QUE MÁS FÁCIL SE ROMPE. `activo: false` significa "mostrar solo
     * los inactivos" — es un filtro tan válido como `true`. Con un `if (activo)`
     * en vez de una comparación contra `null`, ese filtro desaparecería de la
     * query y la pantalla mostraría **todos** los usuarios diciendo que muestra
     * los inactivos. Falla silenciosa: ni error ni pantalla vacía.
     */
    it('manda activo:false, que es un filtro válido y no una ausencia', async () => {
      get.mockResolvedValue({ data: { content: [], page: {} } })
      await listarUsuarios({ activo: false })
      expect(params()).toHaveProperty('activo', false)
    })

    /** `null` sí es ausencia de filtro ("Todos"): no debe viajar. */
    it('omite activo cuando es null', async () => {
      get.mockResolvedValue({ data: { content: [], page: {} } })
      await listarUsuarios({ activo: null })
      expect(params()).not.toHaveProperty('activo')
    })

    /** Un buscador vacío —o que el usuario borró— no debe filtrar nada. */
    it('omite q cuando está vacío o es solo espacios', async () => {
      get.mockResolvedValue({ data: { content: [], page: {} } })
      await listarUsuarios({ q: '   ' })
      expect(params()).not.toHaveProperty('q')
    })

    /** Y lo que se manda va recortado, no con los espacios que quedaron al pegar texto. */
    it('recorta los espacios de q', async () => {
      get.mockResolvedValue({ data: { content: [], page: {} } })
      await listarUsuarios({ q: '  ana  ' })
      expect(params()).toHaveProperty('q', 'ana')
    })
  })

  /**
   * `POST /usuarios` es la ÚNICA forma de crear a alguien con rol ADMINISTRADOR:
   * el registro público siempre da USUARIO. Si `rolSistema` se perdiera por el
   * camino, el alta seguiría funcionando pero con el rol equivocado.
   */
  it('crearUsuario manda los cuatro campos, incluido rolSistema', async () => {
    post.mockResolvedValue({ data: { id: 1 } })
    await crearUsuario({
      nombre: 'Ana Pérez',
      email: 'ana@ucb.edu.bo',
      password: 'prueba123',
      rolSistema: 'ADMINISTRADOR',
    })

    const [url, body] = post.mock.calls[0]!
    expect(url).toBe('/usuarios')
    expect(body).toEqual({
      nombre: 'Ana Pérez',
      email: 'ana@ucb.edu.bo',
      password: 'prueba123',
      rolSistema: 'ADMINISTRADOR',
    })
  })

  /**
   * El `PUT` NO lleva contraseña, y eso no cambió al agregarse el
   * restablecimiento: esa es una acción aparte, con su propio endpoint y sus
   * propios efectos. Si alguna vez apareciera un `password` en el body de la
   * edición, este test avisa que el contrato se mezcló.
   */
  it('actualizarUsuario manda los cuatro campos y ninguna contraseña', async () => {
    put.mockResolvedValue({ data: { id: 7 } })
    await actualizarUsuario(7, {
      nombre: 'Ana P.',
      email: 'ana@ucb.edu.bo',
      rolSistema: 'USUARIO',
      activo: false,
    })

    const [url, body] = put.mock.calls[0]!
    expect(url).toBe('/usuarios/7')
    expect(body).toEqual({
      nombre: 'Ana P.',
      email: 'ana@ucb.edu.bo',
      rolSistema: 'USUARIO',
      activo: false,
    })
    expect(body).not.toHaveProperty('password')
  })

  /** Borrado lógico: pega a DELETE, pero la fila sigue existiendo. */
  it('desactivarUsuario usa DELETE sobre el id', async () => {
    del.mockResolvedValue({ data: null })
    await desactivarUsuario(9)
    expect(del).toHaveBeenCalledWith('/usuarios/9')
  })

  /**
   * La contraseña la genera el backend, no el cliente: este `POST` no manda
   * cuerpo. Si alguna vez el frontend empezara a proponer la contraseña, dejaría
   * de haber una sola fuente de la política (`@PasswordSegura`) y el generador
   * dictable del backend quedaría sin usar.
   */
  it('resetearPassword pega en la ruta del id y no manda cuerpo', async () => {
    post.mockResolvedValue({ data: { password: 'kfru-3mqp-7xtz' } })

    const resultado = await resetearPassword(4)

    const [url, body] = post.mock.calls[0]!
    expect(url).toBe('/usuarios/4/resetear-password')
    expect(body).toBeUndefined()
    expect(resultado).toEqual({ password: 'kfru-3mqp-7xtz' })
  })
})
