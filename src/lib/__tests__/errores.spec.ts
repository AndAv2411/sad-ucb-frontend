import { describe, expect, it, vi } from 'vitest'
import { AxiosError, AxiosHeaders } from 'axios'
import { erroresPorCampo, mensajeError, mostrarError } from '@/lib/errores'
import * as toast from '@/lib/toast'

/**
 * Presentación de errores al usuario.
 *
 * Todos los errores del backend son `ProblemDetail` (RFC 7807) y su campo
 * `detail` ya viene redactado en español y explicando el caso puntual ("El
 * usuario 27 ya es miembro del proyecto 18"), así que mostrarlo tal cual suele
 * ser mejor que inventar un mensaje propio.
 *
 * La división de trabajo es: `mensajeError` extrae el texto, `mostrarError` lo
 * manda a un toast (errores generales) y `erroresPorCampo` lo reparte por campo
 * (errores de formulario).
 */
const cfg = { headers: new AxiosHeaders() }

function axiosErr(status: number, data: unknown) {
  return new AxiosError(
    'Request failed',
    'ERR',
    cfg,
    {},
    {
      status,
      statusText: '',
      headers: {},
      config: cfg,
      data,
    },
  )
}

describe('lib/errores', () => {
  /** Se prefiere el `detail` del backend antes que el mensaje genérico de axios. */
  it('mensajeError devuelve el detail del ProblemDetail', () => {
    const e = axiosErr(409, { title: 'Conflicto', detail: 'El usuario ya es miembro' })
    expect(mensajeError(e)).toBe('El usuario ya es miembro')
  })

  /**
   * No todo lo que llega acá es un error de red: también puede ser un `Error`
   * cualquiera de JavaScript. La función no debe romperse ni devolver
   * `undefined` — la UI la usa sin envolverla en más comprobaciones.
   */
  it('mensajeError da un texto genérico para errores no-axios', () => {
    expect(mensajeError(new Error('boom'))).toBe('boom')
  })

  /**
   * Reparte el `detail` concatenado del backend en un mapa campo→mensaje, para
   * poder pintar cada error debajo de su input. Ver `api/__tests__/http.spec.ts`
   * para el porqué de ese formato.
   */
  it('erroresPorCampo parsea un 400 de validación', () => {
    const e = axiosErr(400, { detail: 'password: mínimo 8; email: inválido' })
    expect(erroresPorCampo(e)).toEqual({ password: 'mínimo 8', email: 'inválido' })
  })

  /**
   * Un 500 o un 403 no son errores "por campo": devolver `{}` es lo que hace
   * que la vista caiga al toast general en vez de intentar señalar un input que
   * no tiene nada de malo.
   */
  it('erroresPorCampo devuelve {} cuando no es un 400 de validación', () => {
    expect(erroresPorCampo(axiosErr(500, { detail: 'error interno' }))).toEqual({})
  })

  /**
   * `mostrarError` usa el `title` del backend como encabezado del toast y el
   * `detail` como cuerpo. Es el atajo que usan casi todas las mutaciones en su
   * bloque `catch`.
   */
  it('mostrarError manda el detail a un Toast', () => {
    const spy = vi.spyOn(toast, 'toastError')
    mostrarError(axiosErr(403, { title: 'Sin permiso', detail: 'No autorizado' }))
    expect(spy).toHaveBeenCalledWith('No autorizado', 'Sin permiso')
  })
})
