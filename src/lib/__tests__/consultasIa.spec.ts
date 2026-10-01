import { beforeEach, describe, expect, it, vi } from 'vitest'
import {
  claveConsulta,
  consultaIa,
  consultar,
  decidirSugerencia,
  limpiarConsultasIa,
} from '@/lib/consultasIa'

/**
 * El estado de las consultas a la IA fuera de los componentes (2026-09-29): una por sub-fase, que sobrevive a
 * cerrar el diálogo y cambiar de pantalla, y que se borra con la sesión.
 */
const CLAVE = claveConsulta('riesgos', 7)

function diferida<T>() {
  let resolver: (v: T) => void = () => {}
  let rechazar: (e: unknown) => void = () => {}
  const promesa = new Promise<T>((res, rej) => {
    resolver = res
    rechazar = rej
  })
  return { promesa, resolver, rechazar }
}

beforeEach(() => limpiarConsultasIa())

describe('consultasIa', () => {
  it('la clave distingue el tipo y la sub-fase', () => {
    expect(claveConsulta('riesgos', 7)).not.toBe(claveConsulta('procedimientos', 7))
    expect(claveConsulta('riesgos', 7)).not.toBe(claveConsulta('riesgos', 8))
  })

  it('con una consulta en curso no lanza otra para la misma sub-fase', async () => {
    const d = diferida<string>()
    const pedir = vi.fn<() => Promise<string>>(() => d.promesa)
    void consultar(CLAVE, pedir)
    void consultar(CLAVE, pedir)
    expect(pedir).toHaveBeenCalledTimes(1)
    expect(consultaIa(CLAVE).consultando).toBe(true)
    expect(consultaIa(CLAVE).iniciadaEn).toBeTypeOf('number')

    d.resolver('listo')
    await d.promesa
    await Promise.resolve()
    expect(consultaIa(CLAVE)).toMatchObject({ consultando: false, iniciadaEn: null, resultado: 'listo' })
  })

  it('un resultado nuevo borra las decisiones del anterior', async () => {
    await consultar(CLAVE, async () => 'primero')
    decidirSugerencia(CLAVE, 0, 'aceptada')
    expect(consultaIa(CLAVE).decisiones).toEqual({ 0: 'aceptada' })
    await consultar(CLAVE, async () => 'segundo')
    expect(consultaIa(CLAVE).decisiones).toEqual({})
  })

  it('si la consulta nueva falla, se conserva el resultado anterior junto al error', async () => {
    await consultar(CLAVE, async () => 'bueno')
    await consultar(CLAVE, async () => {
      throw new Error('El servicio de IA no está disponible')
    })
    expect(consultaIa(CLAVE)).toMatchObject({ resultado: 'bueno', consultando: false })
    expect(consultaIa(CLAVE).error).toContain('no está disponible')
  })

  /**
   * Una consulta que termina después de cerrar la sesión no puede aparecer en la sesión siguiente del
   * mismo navegador: serían sugerencias sobre el proyecto de otra persona.
   */
  it('una consulta que termina después de cerrar la sesión no escribe nada', async () => {
    const d = diferida<string>()
    const pendiente = consultar(CLAVE, () => d.promesa)
    limpiarConsultasIa()
    d.resolver('de la sesión anterior')
    await pendiente
    expect(consultaIa(CLAVE)).toMatchObject({ resultado: null, consultando: false })
  })
})
