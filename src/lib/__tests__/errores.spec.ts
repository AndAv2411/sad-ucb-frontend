import { describe, expect, it, vi } from 'vitest'
import { AxiosError, AxiosHeaders } from 'axios'
import { erroresPorCampo, mensajeError, mostrarError } from '@/lib/errores'
import * as toast from '@/lib/toast'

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
  it('mensajeError devuelve el detail del ProblemDetail', () => {
    const e = axiosErr(409, { title: 'Conflicto', detail: 'El usuario ya es miembro' })
    expect(mensajeError(e)).toBe('El usuario ya es miembro')
  })

  it('mensajeError da un texto genérico para errores no-axios', () => {
    expect(mensajeError(new Error('boom'))).toBe('boom')
  })

  it('erroresPorCampo parsea un 400 de validación', () => {
    const e = axiosErr(400, { detail: 'password: mínimo 8; email: inválido' })
    expect(erroresPorCampo(e)).toEqual({ password: 'mínimo 8', email: 'inválido' })
  })

  it('erroresPorCampo devuelve {} cuando no es un 400 de validación', () => {
    expect(erroresPorCampo(axiosErr(500, { detail: 'error interno' }))).toEqual({})
  })

  it('mostrarError manda el detail a un Toast', () => {
    const spy = vi.spyOn(toast, 'toastError')
    mostrarError(axiosErr(403, { title: 'Sin permiso', detail: 'No autorizado' }))
    expect(spy).toHaveBeenCalledWith('No autorizado', 'Sin permiso')
  })
})
