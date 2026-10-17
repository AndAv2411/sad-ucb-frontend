import { describe, expect, it, vi } from 'vitest'
import { AxiosError, AxiosHeaders } from 'axios'
import {
  erroresPorCampo,
  esContrasenaTemporalPendiente,
  mensajeError,
  mostrarError,
  sesionRechazada,
  sinErroresDeLista,
} from '@/lib/errores'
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

/**
 * Los errores de una lista dinámica se indexan por **posición**
 * (`competidores.1.razonSocial`). Al borrar una fila, las posiciones de las que
 * siguen se corren, así que un error guardado pasaría a señalar la fila
 * equivocada. Esto lo evita sin llevarse por delante los errores de los campos
 * de texto, que no cambiaron.
 */
describe('sinErroresDeLista', () => {
  const errores = {
    sectorEconomico: 'Máximo 5000 caracteres',
    'competidores.0.razonSocial': 'Obligatoria',
    'competidores.2.razonSocial': 'Obligatoria',
  }

  it('quita todos los errores de la lista', () => {
    const r = sinErroresDeLista(errores, 'competidores')
    expect(Object.keys(r)).toEqual(['sectorEconomico'])
  })

  /** Lo que NO debe hacer: borrar los errores de los demás campos. */
  it('conserva los errores de los campos de texto', () => {
    expect(sinErroresDeLista(errores, 'competidores').sectorEconomico).toBe(
      'Máximo 5000 caracteres',
    )
  })

  /** No confunde un campo que empieza igual con una entrada de la lista. */
  it('no toca un campo cuyo nombre comparte prefijo', () => {
    const r = sinErroresDeLista(
      { competidoresTotales: 'x', 'competidores.0.a': 'y' },
      'competidores',
    )
    expect(r).toEqual({ competidoresTotales: 'x' })
  })

  it('no rompe con un mapa vacío', () => {
    expect(sinErroresDeLista({}, 'equipo')).toEqual({})
  })
})

/**
 * Los dos 403 que existen en la aplicación significan lo contrario, y hay que
 * poder distinguirlos: "no tienes permiso" es un callejón, y el candado de
 * contraseña temporal es un desvío con salida.
 *
 * **Confundirlos tiene una consecuencia concreta**, no teórica: `sesionRechazada`
 * trata cualquier 403 como sesión inválida, y `auth.restaurar()` borra los
 * tokens cuando eso da `true`. Sin la distinción, el candado expulsaría al
 * usuario al login en vez de mandarlo a definir su contraseña — justo a la
 * persona que está haciendo lo correcto.
 */
describe('el candado de contraseña temporal', () => {
  const candado = axiosErr(403, {
    title: 'Contraseña temporal',
    detail: 'Define una propia para volver a usar el sistema.',
  })
  const sinPermiso = axiosErr(403, {
    title: 'Acceso denegado',
    detail: 'No tienes permisos para esta operación',
  })

  it('reconoce el 403 del candado', () => {
    expect(esContrasenaTemporalPendiente(candado)).toBe(true)
  })

  /** El que más importa: un 403 de permisos NO es el candado. */
  it('no confunde un 403 de falta de permiso', () => {
    expect(esContrasenaTemporalPendiente(sinPermiso)).toBe(false)
  })

  it('tampoco confunde un 401', () => {
    expect(esContrasenaTemporalPendiente(axiosErr(401, { title: 'Sesión inválida' }))).toBe(false)
  })

  /** La razón de ser de la distinción: la sesión del candado es válida. */
  it('no cuenta como sesión rechazada, y el 403 de permisos sí', () => {
    expect(sesionRechazada(candado)).toBe(false)
    expect(sesionRechazada(sinPermiso)).toBe(true)
    expect(sesionRechazada(axiosErr(401, { title: 'Sesión inválida' }))).toBe(true)
  })
})
