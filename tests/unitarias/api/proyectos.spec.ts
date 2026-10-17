import { describe, expect, it, vi } from 'vitest'
import { SIN_PERIODO } from '@/lib/periodo'

/**
 * Cliente de la API de proyectos.
 *
 * Estos tests NO llaman al backend: mockean axios y verifican **cómo se arma
 * cada request** (ruta, query params, body). Sirven como documentación
 * ejecutable del contrato — si alguien cambia una ruta o un parámetro por
 * descuido, falla acá y no en producción.
 */
type Respuesta = Promise<{ data: unknown }>

const post = vi.fn<(url: string, body?: unknown, config?: unknown) => Respuesta>()
const get = vi.fn<(url: string, config?: unknown) => Respuesta>()
const del = vi.fn<(url: string) => Respuesta>()
const put = vi.fn<(url: string, body?: unknown) => Respuesta>()

vi.mock('@/api/http', () => ({
  http: {
    get: (...args: [string, unknown?]) => get(...args),
    post: (...args: [string, unknown?, unknown?]) => post(...args),
    put: (...args: [string, unknown?]) => put(...args),
    delete: (...args: [string]) => del(...args),
  },
}))

const { crearProyecto, listarProyectos, listarPeriodos, quitarMiembro, cambiarRolMiembro } =
  await import('@/api/proyectos')

describe('api/proyectos', () => {
  it('crearProyecto manda SIEMPRE miembros vacío', async () => {
    // El request acepta `miembros: [{usuarioId, rol}]` para alta directa, pero
    // el frontend no puede resolver un `usuarioId` (GET /usuarios es solo
    // ADMINISTRADOR). El equipo se arma con invitaciones, así que esta lista nunca
    // debe llevar nada.
    post.mockResolvedValue({ data: { id: 21 } })

    await crearProyecto({
      nombre: 'Auditoría 2026',
      razonSocial: 'Empresa S.A.',
      fechaInicio: '2026-01-01',
      fechaFin: '2026-06-30',
      horasPresupuestadas: 120,
      moneda: 'BOB',
      periodo: '2026-2',
      rolCreador: 'GERENTE',
    })

    const [url, body] = post.mock.calls[0]!
    expect(url).toBe('/proyectos')
    expect((body as { miembros: unknown[] }).miembros).toEqual([])
    expect(body).toMatchObject({ rolCreador: 'GERENTE', moneda: 'BOB' })
  })

  /**
   * El listado usa el `Pageable` de Spring (`?page=&size=`). Si no se mandan
   * los parámetros, el backend aplica sus propios valores por defecto y la
   * paginación de la tabla se desincroniza de lo que muestra.
   */
  it('listarProyectos usa la paginación de Spring con valores por defecto', async () => {
    get.mockResolvedValue({ data: { content: [], page: {} } })
    await listarProyectos()

    const config = get.mock.calls[0]![1] as { params: Record<string, unknown> }
    expect(config.params).toMatchObject({ page: 0, size: 10 })
  })

  /** Y cuando el usuario cambia de página, ese número tiene que llegar al servidor. */
  it('listarProyectos respeta la página pedida', async () => {
    get.mockResolvedValue({ data: { content: [], page: {} } })
    await listarProyectos({ page: 3, size: 25 })

    const config = get.mock.calls[0]![1] as { params: Record<string, unknown> }
    expect(config.params).toMatchObject({ page: 3, size: 25 })
  })

  /**
   * Búsqueda y filtro por estado (agregados al backend el 2026-09-04).
   *
   * Los filtros **no** relajan el autoscoping: el backend usa dos consultas
   * distintas —una para ADMINISTRADOR, otra recortada por membresía— y el recorte
   * es incondicional. Verificado contra el backend real: un usuario que no es
   * miembro y busca un proyecto ajeno por su nombre exacto recibe `[]`. Este
   * test solo fija que el cliente manda los parámetros; la garantía es del
   * servidor y no puede vivir acá.
   */
  describe('filtros de búsqueda', () => {
    const params = () => (get.mock.calls[0]![1] as { params: Record<string, unknown> }).params

    it('manda q y estado junto con la paginación', async () => {
      get.mockResolvedValue({ data: { content: [], page: {} } })
      await listarProyectos({ page: 0, q: 'banco', estado: 'EN_REVISION' })
      expect(params()).toMatchObject({ page: 0, q: 'banco', estado: 'EN_REVISION' })
    })

    /** Buscador vacío —o que el usuario borró— no debe filtrar nada. */
    it('omite q cuando está vacío o es solo espacios', async () => {
      get.mockResolvedValue({ data: { content: [], page: {} } })
      await listarProyectos({ q: '   ' })
      expect(params()).not.toHaveProperty('q')
    })

    it('recorta los espacios de q', async () => {
      get.mockResolvedValue({ data: { content: [], page: {} } })
      await listarProyectos({ q: '  banco  ' })
      expect(params()).toHaveProperty('q', 'banco')
    })

    /** `null` es "todos los estados": no debe viajar como filtro. */
    it('omite estado cuando es null', async () => {
      get.mockResolvedValue({ data: { content: [], page: {} } })
      await listarProyectos({ estado: null })
      expect(params()).not.toHaveProperty('estado')
    })

    /**
     * El período es la cohorte del proyecto ("2026-2"). La comparación del
     * backend es **exacta**, no parcial como la de `q`: mandar "2026" no trae
     * los dos semestres, trae cero. Por eso el valor sale siempre de un
     * desplegable y nunca de texto escrito a mano.
     */
    it('manda periodo tal cual, sin recortarlo ni completarlo', async () => {
      get.mockResolvedValue({ data: { content: [], page: {} } })
      await listarProyectos({ periodo: '2026-2' })
      expect(params()).toHaveProperty('periodo', '2026-2')
    })

    /**
     * `SIN_PERIODO` es un valor **reservado**, no una cohorte: el backend lo
     * traduce a `periodo IS NULL` para traer los proyectos anteriores al campo.
     * Tiene que viajar tal cual — si alguien lo filtrara por "no parece un
     * período válido", esa opción del desplegable dejaría de funcionar.
     */
    it('manda el centinela SIN_PERIODO sin tratarlo como período inválido', async () => {
      get.mockResolvedValue({ data: { content: [], page: {} } })
      await listarProyectos({ periodo: SIN_PERIODO })
      expect(params()).toHaveProperty('periodo', 'SIN_PERIODO')
    })

    it('omite periodo cuando es null', async () => {
      get.mockResolvedValue({ data: { content: [], page: {} } })
      await listarProyectos({ periodo: null })
      expect(params()).not.toHaveProperty('periodo')
    })

    /** Los tres filtros son independientes y se combinan con AND en el servidor. */
    it('combina los tres filtros', async () => {
      get.mockResolvedValue({ data: { content: [], page: {} } })
      await listarProyectos({ q: 'banco', estado: 'EN_PROCESO', periodo: '2026-2' })
      expect(params()).toMatchObject({ q: 'banco', estado: 'EN_PROCESO', periodo: '2026-2' })
    })
  })

  /**
   * Pobla el desplegable del filtro. Sin este endpoint habría que descargar
   * todos los proyectos solo para saber qué cohortes existen.
   */
  it('listarPeriodos pega al endpoint dedicado, sin parámetros', async () => {
    get.mockResolvedValue({ data: ['2026-2', '2026-1'] })
    const r = await listarPeriodos()
    expect(get.mock.calls[0]![0]).toBe('/proyectos/periodos')
    expect(r).toEqual(['2026-2', '2026-1'])
  })

  /**
   * No hay un endpoint de "salir": salir es sacarse a uno mismo. La UI lo llama
   * con el propio `usuarioId`. El backend igual protege el caso extremo —
   * responde 409 si la salida dejaría el proyecto sin miembros, o sin ningún
   * revisor u operativo (nadie podría preparar o aprobar fases).
   */
  it('quitarMiembro es el mismo endpoint que usa "Salir del proyecto"', async () => {
    del.mockResolvedValue({ data: null })
    await quitarMiembro(21, 31)
    expect(del).toHaveBeenCalledWith('/proyectos/21/miembros/31')
  })

  /**
   * El rol viaja en el **cuerpo** (`MiembroRolRequest { rol }`), no en la ruta
   * ni como query param. Es la clase de detalle que una refactorización pierde
   * en silencio: el backend respondería 400 y nadie sabría por qué.
   */
  it('cambiarRolMiembro hace PUT con el rol en el cuerpo', async () => {
    put.mockResolvedValue({ data: {} })
    await cambiarRolMiembro(12, 34, 'SUPERVISOR')
    expect(put).toHaveBeenCalledWith('/proyectos/12/miembros/34', { rol: 'SUPERVISOR' })
  })
})
