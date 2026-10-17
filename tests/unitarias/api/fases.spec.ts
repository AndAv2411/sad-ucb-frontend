import { describe, expect, it, vi } from 'vitest'

/**
 * Cliente de la API de fases: índice del proyecto y máquina de estados.
 *
 * Se verifica cómo se arma cada request, sin llamar al backend. Las REGLAS de
 * la máquina de estados (qué transición se puede hacer desde dónde) se prueban
 * aparte, en `lib/__tests__/fases.spec.ts`.
 */
type Respuesta = Promise<{ data: unknown }>

const post = vi.fn<(url: string, body?: unknown) => Respuesta>()
const get = vi.fn<(url: string) => Respuesta>()

vi.mock('@/api/http', () => ({
  http: {
    get: (...args: [string]) => get(...args),
    post: (...args: [string, unknown?]) => post(...args),
  },
}))

const { getIndiceFases, getFase, prepararFase, aprobarFase, observarFase, getHistorialFase } =
  await import('@/api/fases')

describe('api/fases', () => {
  /**
   * Detalle fácil de equivocar: el índice de fases cuelga del proyecto
   * (`/proyectos/{id}/fases`) pero una fase concreta se pide por su propio id
   * (`/fases/{id}`), sin el proyecto en la ruta. Son dos jerarquías distintas.
   */
  it('el índice cuelga del proyecto y la fase individual no', async () => {
    get.mockResolvedValue({ data: [] })
    await getIndiceFases(21)
    expect(get).toHaveBeenCalledWith('/proyectos/21/fases')

    get.mockResolvedValue({ data: {} })
    await getFase(212)
    expect(get).toHaveBeenCalledWith('/fases/212')
  })

  /**
   * Preparar y aprobar no llevan cuerpo: quién ejecuta la acción sale del token
   * y el estado destino está implícito en el endpoint. Mandar un body no rompe,
   * pero deja el código sugiriendo parámetros que no existen.
   */
  it('preparar y aprobar no llevan body', async () => {
    post.mockResolvedValue({ data: {} })
    await prepararFase(212)
    expect(post).toHaveBeenCalledWith('/fases/212/preparar')

    post.mockResolvedValue({ data: {} })
    await aprobarFase(212)
    expect(post).toHaveBeenCalledWith('/fases/212/aprobar')
  })

  /**
   * Observar es la excepción: el comentario es obligatorio (`@NotBlank` en el
   * backend) porque es lo único que le dice al equipo operativo qué corregir.
   * Sin él la observación sería un rechazo mudo.
   */
  it('observar manda el comentario, que es obligatorio en el backend', async () => {
    post.mockResolvedValue({ data: {} })
    await observarFase(212, 'Falta el marco regulatorio')
    expect(post).toHaveBeenCalledWith('/fases/212/observar', {
      comentario: 'Falta el marco regulatorio',
    })
  })

  /**
   * El historial de transiciones no viene dentro de la fase: es una llamada
   * aparte. Por eso en la UI se pide recién al abrir el diálogo, y no en cada
   * carga de la pantalla.
   */
  it('el historial es un endpoint aparte de la fase', async () => {
    get.mockResolvedValue({ data: [] })
    await getHistorialFase(212)
    expect(get).toHaveBeenCalledWith('/fases/212/historial')
  })
})
