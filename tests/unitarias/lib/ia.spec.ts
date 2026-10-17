import { describe, expect, it } from 'vitest'
import { AxiosError } from 'axios'
import { avisoRespaldo, mensajeAlAceptar, sinRespaldoNormativo } from '@/lib/ia'

/** Reglas de la asistencia de IA que comparten la 4.3 y la 5.3. */
describe('respaldo normativo (2026-10-08)', () => {
  it('avisa sin base o sin fragmentos que tengan que ver; con normas, nada', () => {
    expect(avisoRespaldo('BASE_VACIA')).toContain('está vacía')
    expect(avisoRespaldo('SIN_FRAGMENTOS_RELEVANTES')).toContain('Ningún documento')
    expect(avisoRespaldo('NORMATIVO')).toBe('')
    expect(avisoRespaldo(undefined)).toBe('')
  })

  it('sin respaldo es la sugerencia sin referencia, aunque venga en blanco', () => {
    expect(sinRespaldoNormativo({ referenciaNia: null })).toBe(true)
    expect(sinRespaldoNormativo({ referenciaNia: '  ' })).toBe(true)
    expect(sinRespaldoNormativo({ referenciaNia: 'NIA 315' })).toBe(false)
  })
})

describe('mensajeAlAceptar', () => {
  const error400 = (detail: string) =>
    new AxiosError('400', 'ERR_BAD_REQUEST', undefined, undefined, {
      status: 400,
      data: { title: 'Error de validación', detail },
    } as never)

  it('una sugerencia cuyo riesgo o ciclo ya no existe se explica en palabras', () => {
    expect(mensajeAlAceptar(error400('riesgoId: no es un riesgo de la matriz de 4.3 de este proyecto'))).toContain(
      'El riesgo de esta sugerencia ya no está en la matriz',
    )
    expect(mensajeAlAceptar(error400('cicloId: no es un ciclo de este proyecto'))).toContain(
      'El ciclo de esta sugerencia ya no existe',
    )
  })
})
