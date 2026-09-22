import { describe, expect, it, vi } from 'vitest'

/**
 * Cliente de evidencias (subida genérica de archivos por sub-fase).
 *
 * Fija la forma concreta en que este cliente arma cada request. No pretende
 * decir que sea la única válida: para la subida, el backend acepta los campos
 * tanto en la query string como dentro del multipart (ver `api/evidencias.ts`).
 */
type Respuesta = Promise<{ data: unknown }>

const post = vi.fn<(url: string, body?: unknown, config?: unknown) => Respuesta>()
const get = vi.fn<(url: string, config?: unknown) => Respuesta>()
const del = vi.fn<(url: string) => Respuesta>()

vi.mock('@/api/http', () => ({
  TIMEOUT_MS: 30_000,
  TIMEOUT_ARCHIVOS_MS: 300_000,
  http: {
    get: (...args: [string, unknown?]) => get(...args),
    post: (...args: [string, unknown?, unknown?]) => post(...args),
    delete: (...args: [string]) => del(...args),
  },
}))

const { subirEvidencia, listarEvidencias, borrarEvidencia } = await import('@/api/evidencias')

describe('api/evidencias', () => {
  describe('subirEvidencia', () => {
    it('manda faseId, contexto y cicloId como query params, y solo el archivo en el multipart', async () => {
      // El backend acepta las dos formas (`@RequestParam` en multipart lee de
      // la query y de las partes del formulario). Este test fija la que usa el
      // cliente para que el `contexto` no se pierda por el camino en una
      // refactorización — no para prohibir la otra.
      post.mockResolvedValue({ data: { id: 1 } })
      const archivo = new File(['x'], 'cuestionario.pdf', { type: 'application/pdf' })

      await subirEvidencia({ archivo, faseId: 212, contexto: 'CUESTIONARIO_CI', cicloId: 7 })

      const [url, body, config] = post.mock.calls[0]!
      expect(url).toBe('/evidencias')
      expect((config as { params: unknown }).params).toEqual({
        faseId: 212,
        contexto: 'CUESTIONARIO_CI',
        cicloId: 7,
      })

      const form = body as FormData
      expect(form).toBeInstanceOf(FormData)
      expect(form.get('archivo')).toBe(archivo)
      expect(form.get('faseId')).toBeNull()
      expect(form.get('contexto')).toBeNull()
      expect(form.get('descripcion')).toBeNull()
    })

    it('manda la descripción en el multipart, recortada, y no en la URL', async () => {
      post.mockResolvedValue({ data: { id: 1 } })
      const archivo = new File(['x'], 'acta.pdf', { type: 'application/pdf' })

      await subirEvidencia({ archivo, faseId: 3, contexto: 'OTRO', descripcion: '  Acta de inicio  ' })

      const [, body, config] = post.mock.calls[0]!
      expect((body as FormData).get('descripcion')).toBe('Acta de inicio')
      expect((config as { params: Record<string, unknown> }).params).not.toHaveProperty('descripcion')
    })

    it('omite una descripción en blanco', async () => {
      post.mockResolvedValue({ data: { id: 1 } })
      const archivo = new File(['x'], 'acta.pdf', { type: 'application/pdf' })

      await subirEvidencia({ archivo, faseId: 3, contexto: 'OTRO', descripcion: '   ' })

      expect((post.mock.calls[0]![1] as FormData).has('descripcion')).toBe(false)
    })

    /**
     * El ciclo de negocio es opcional. Mandar `cicloId=null` no es lo mismo que
     * omitirlo: el backend lo interpretaría como un valor y podría fallar el
     * parseo, así que la clave directamente no debe aparecer.
     */
    it('omite cicloId cuando no se seleccionó ningún ciclo', async () => {
      post.mockResolvedValue({ data: { id: 2 } })
      const archivo = new File(['x'], 'a.pdf', { type: 'application/pdf' })

      await subirEvidencia({ archivo, faseId: 5, contexto: 'FLUJOGRAMA', cicloId: null })

      const config = post.mock.calls[0]![2] as { params: Record<string, unknown> }
      expect(config.params).not.toHaveProperty('cicloId')
    })
  })

  describe('listarEvidencias', () => {
    /**
     * Las evidencias se listan por PROYECTO, no por fase. Lo que separa los
     * cuestionarios de los flujogramas es el `contexto` — sin ese filtro, cada
     * pantalla mostraría los archivos de todas las demás.
     */
    it('lista por proyecto filtrando por contexto', async () => {
      get.mockResolvedValue({ data: [] })
      await listarEvidencias(21, { contexto: 'FLUJOGRAMA' })

      const [url, config] = get.mock.calls[0]!
      expect(url).toBe('/proyectos/21/evidencias')
      expect((config as { params: unknown }).params).toEqual({ contexto: 'FLUJOGRAMA' })
    })

    /**
     * `faseId` es lo que separa los documentos de respaldo (`contexto=OTRO`),
     * que existen en las 11 sub-fases: sin él, al abrir la 1.1 se verían
     * también los archivos adjuntados en 3.2, 4.1 y todas las demás.
     *
     * El recorte lo hace el servidor. Hasta el 2026-09-04 se hacía en el
     * cliente porque el endpoint no aceptaba este filtro; si alguien lo quita
     * de acá, la pantalla vuelve a mezclar sub-fases sin que nada falle a la
     * vista, así que este test es la red.
     */
    it('manda faseId para no mezclar los archivos de otras sub-fases', async () => {
      get.mockResolvedValue({ data: [] })
      await listarEvidencias(21, { contexto: 'OTRO', faseId: 212 })

      const config = get.mock.calls[0]![1] as { params: Record<string, unknown> }
      expect(config.params).toEqual({ contexto: 'OTRO', faseId: 212 })
    })

    it('no manda filtros vacíos cuando no se pide ninguno', async () => {
      get.mockResolvedValue({ data: [] })
      await listarEvidencias(21)

      const config = get.mock.calls[0]![1] as { params: Record<string, unknown> }
      expect(config.params).toEqual({})
    })

    /** `faseId: undefined` (el caso de una pantalla sin fase) no debe viajar como clave. */
    it('omite faseId cuando no se pide ninguna sub-fase', async () => {
      get.mockResolvedValue({ data: [] })
      await listarEvidencias(21, { contexto: 'OTRO', faseId: null })

      const config = get.mock.calls[0]![1] as { params: Record<string, unknown> }
      expect(config.params).not.toHaveProperty('faseId')
    })
  })

  /**
   * Borrar va por el id de la evidencia, sin el proyecto en la ruta — igual que
   * `GET /fases/{id}`, es otra jerarquía. Cualquier miembro puede borrar, no
   * solo quien subió, salvo que la fase esté aprobada (el backend responde 409).
   */
  it('borrarEvidencia pega al endpoint plano, no al del proyecto', async () => {
    del.mockResolvedValue({ data: null })
    await borrarEvidencia(17)
    expect(del).toHaveBeenCalledWith('/evidencias/17')
  })

  /** Hasta 25 MB: el tope general de 30 s cortaría subidas legítimas. */
  it('sube con el timeout largo, no con el general', async () => {
    post.mockResolvedValue({ data: {} })
    await subirEvidencia({
      archivo: new File(['x'], 'a.pdf', { type: 'application/pdf' }),
      faseId: 1,
      contexto: 'OTRO',
    })
    const config = post.mock.calls[0]![2] as { timeout?: number }
    // Ídem: importa que sea largo, no cuánto exactamente.
    expect(config.timeout).toBeGreaterThan(60_000)
  })
})
