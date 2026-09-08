import { describe, expect, it, vi } from 'vitest'

/**
 * Cliente de la sub-fase 2.2 — Tiempo y recursos.
 *
 * Dos cosas que conviene fijar: las fechas viajan como `LocalDate`
 * ("YYYY-MM-DD", sin hora ni zona) y los entregables son valores del enum
 * `TipoEntregable` **sin repetir** — el backend responde 400 si llega el mismo
 * dos veces, y por eso la UI los modela como casillas.
 */
type Respuesta = Promise<{ data: unknown }>

const get = vi.fn<(url: string) => Respuesta>()
const put = vi.fn<(url: string, body?: unknown) => Respuesta>()

vi.mock('@/api/http', () => ({
  http: { get: (...a: [string]) => get(...a), put: (...a: [string, unknown?]) => put(...a) },
}))

const { getTiempoRecurso, guardarTiempoRecurso } = await import('@/api/tiempoRecurso')

const VACIO = {
  presupuesto: null,
  moneda: null,
  fechaInicio: null,
  fechaFin: null,
  fechaTrabajoCampoInicio: null,
  fechaTrabajoCampoFin: null,
  fechaReunionCierreGerencia: null,
  sucursales: [],
  entregables: [],
  version: null,
}

describe('api/tiempoRecurso', () => {
  it('lee el contenido por id de FASE', async () => {
    get.mockResolvedValue({ data: {} })
    await getTiempoRecurso(410)
    expect(get).toHaveBeenCalledWith('/fases/410/tiempo-recurso')
  })

  /** Las cinco fechas son de calendario: nunca llevan hora ni sufijo Z. */
  it('manda las fechas en formato LocalDate', async () => {
    put.mockResolvedValue({ data: {} })
    await guardarTiempoRecurso(410, {
      ...VACIO,
      fechaInicio: '2026-03-02',
      fechaTrabajoCampoFin: '2026-05-30',
    })

    const body = put.mock.calls[0]![1] as Record<string, unknown>
    expect(body.fechaInicio).toBe('2026-03-02')
    expect(body.fechaTrabajoCampoFin).toBe('2026-05-30')
    expect(String(body.fechaInicio)).not.toMatch(/T|Z/)
  })

  /** Las dos listas son reemplazo completo: van enteras, incluso vacías. */
  it('manda sucursales y entregables como listas, aunque estén vacías', async () => {
    put.mockResolvedValue({ data: {} })
    await guardarTiempoRecurso(410, VACIO)

    const body = put.mock.calls[0]![1] as Record<string, unknown>
    expect(body.sucursales).toEqual([])
    expect(body.entregables).toEqual([])
  })

  it('manda los entregables como valores del enum', async () => {
    put.mockResolvedValue({ data: {} })
    await guardarTiempoRecurso(410, {
      ...VACIO,
      entregables: ['DICTAMEN', 'INFORME_FISCAL'],
      sucursales: [{ nombreSucursal: 'Sucursal El Alto', orden: 1 }],
    })

    const body = put.mock.calls[0]![1] as {
      entregables: string[]
      sucursales: { orden: number }[]
    }
    expect(body.entregables).toEqual(['DICTAMEN', 'INFORME_FISCAL'])
    expect(body.sucursales[0]!.orden).toBe(1)
  })
})
