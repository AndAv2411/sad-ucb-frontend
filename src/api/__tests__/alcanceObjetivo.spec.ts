import { describe, expect, it, vi } from 'vitest'

/**
 * Cliente de la sub-fase 2.1 — Alcance y objetivos.
 *
 * Lo que más importa fijar acá es el **equipo del encargo**: el backend lo
 * guarda por reemplazo completo (`deleteByAlcanceObjetivoId` + `saveAll`), así
 * que mandar una lista parcial no actualiza, **borra el resto**.
 */
type Respuesta = Promise<{ data: unknown }>

const get = vi.fn<(url: string) => Respuesta>()
const put = vi.fn<(url: string, body?: unknown) => Respuesta>()

vi.mock('@/api/http', () => ({
  http: { get: (...a: [string]) => get(...a), put: (...a: [string, unknown?]) => put(...a) },
}))

const { getAlcanceObjetivo, guardarAlcanceObjetivo } = await import('@/api/alcanceObjetivo')

describe('api/alcanceObjetivo', () => {
  it('lee el contenido por id de FASE', async () => {
    get.mockResolvedValue({ data: {} })
    await getAlcanceObjetivo(300)
    expect(get).toHaveBeenCalledWith('/fases/300/alcance-objetivo')
  })

  /**
   * `orden` es `short` en el backend, no admite null (a diferencia del
   * `orden` de los competidores en 1.1). Si llegara vacío, el request falla.
   */
  it('manda el equipo completo con su orden', async () => {
    put.mockResolvedValue({ data: {} })
    await guardarAlcanceObjetivo(300, {
      objetivoPrincipal: 'Dictaminar los estados financieros',
      objetivosEspecificos: null,
      alcanceTrabajo: null,
      enfoqueAuditoria: null,
      version: null,
      equipo: [
        { nombre: 'Ana Pérez', cargo: 'Gerente', responsabilidad: 'Supervisión', orden: 1 },
        { nombre: 'Luis Rojas', cargo: null, responsabilidad: null, orden: 2 },
      ],
    })

    const [url, body] = put.mock.calls[0]!
    expect(url).toBe('/fases/300/alcance-objetivo')
    const enviado = body as { equipo: { nombre: string; orden: number }[] }
    expect(enviado.equipo).toHaveLength(2)
    expect(enviado.equipo.map((m) => m.orden)).toEqual([1, 2])
    expect(enviado.equipo[1]!.nombre).toBe('Luis Rojas')
  })

  /** Vaciar el roster es legítimo: se manda `[]`, no se omite la clave. */
  it('manda equipo vacío como lista, no omitido', async () => {
    put.mockResolvedValue({ data: {} })
    await guardarAlcanceObjetivo(7, {
      objetivoPrincipal: null,
      objetivosEspecificos: null,
      alcanceTrabajo: null,
      enfoqueAuditoria: null,
      version: null,
      equipo: [],
    })
    expect((put.mock.calls[0]![1] as { equipo: unknown }).equipo).toEqual([])
  })
})
