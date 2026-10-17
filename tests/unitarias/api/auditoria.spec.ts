import { describe, expect, it, vi } from 'vitest'

/**
 * Cliente de la bitácora.
 *
 * Lo que se fija acá es que los filtros **ausentes no viajen**: mandarlos vacíos
 * ensucia la clave de caché de TanStack Query y hace que dos vistas idénticas se
 * pidan dos veces. Y que `page`/`size` viajen siempre, porque la bitácora crece
 * sin techo y pedirla sin paginar traería la tabla entera.
 */
type Respuesta = Promise<{ data: unknown }>

const get = vi.fn<(url: string, config?: unknown) => Respuesta>()

vi.mock('@/api/http', () => ({
  http: { get: (...a: [string, unknown?]) => get(...a) },
}))

const { listarBitacora, listarAccionesBitacora } = await import('@/api/auditoria')

const params = () => (get.mock.calls[0]![1] as { params: Record<string, unknown> }).params

describe('api/auditoria', () => {
  it('pide la página con su tamaño', async () => {
    get.mockResolvedValue({ data: {} })
    await listarBitacora({ page: 2, size: 15 })

    expect(get.mock.calls[0]![0]).toBe('/auditoria')
    expect(params()).toEqual({ page: 2, size: 15 })
  })

  it('no manda los filtros que no se usaron', async () => {
    get.mockResolvedValue({ data: {} })
    await listarBitacora({
      page: 0,
      size: 15,
      accion: null,
      desde: null,
      usuarioId: null,
      q: '   ',
      soloAdministradores: false,
    })

    // `soloAdministradores: false` es el default del backend: mandarlo no aporta
    // nada y ensucia la clave de caché. Y un buscador con espacios es vacío.
    expect(params()).toEqual({ page: 0, size: 15 })
  })

  it('manda el buscador por autor recortado, y el filtro de administradores solo si está activo', async () => {
    get.mockResolvedValue({ data: {} })
    await listarBitacora({ page: 0, size: 15, q: '  ana  ', soloAdministradores: true })

    expect(params()).toEqual({ page: 0, size: 15, q: 'ana', soloAdministradores: true })
  })

  it('manda los filtros que sí se usaron', async () => {
    get.mockResolvedValue({ data: {} })
    await listarBitacora({
      page: 0,
      size: 15,
      accion: 'USUARIO_ROL_CAMBIADO',
      usuarioId: 7,
      desde: '2026-09-01T00:00:00-04:00',
    })

    expect(params()).toEqual({
      page: 0,
      size: 15,
      accion: 'USUARIO_ROL_CAMBIADO',
      usuarioId: 7,
      desde: '2026-09-01T00:00:00-04:00',
    })
  })

  it('pide el catálogo de acciones al backend', async () => {
    get.mockResolvedValue({ data: [] })
    await listarAccionesBitacora()
    expect(get.mock.calls[0]![0]).toBe('/auditoria/acciones')
  })
})
