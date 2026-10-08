import { describe, expect, it } from 'vitest'
import { agruparProcedimientos, cuentasConocidas, sugerenciaUbicada } from '@/lib/programa'
import type { Procedimiento } from '@/api/programa'

/** El programa de la 5.3 por ciclo o por cuenta (B7, V52). */
const proc = (id: number, cicloNombre: string | null, cuenta: string | null = null): Procedimiento => ({
  id,
  faseId: 1,
  riesgoId: null,
  riesgoDescripcion: null,
  cicloId: cicloNombre ? id : null,
  cicloNombre,
  cuenta,
  procedimiento: `P${id}`,
  aserciones: [],
  responsable: null,
  referenciaPapelTrabajo: null,
  referenciaNia: null,
  sugeridoPorIa: false,
  sinRespaldoNormativo: false,
  justificacionAceptacion: null,
  creadoEn: '2026-10-08T12:00:00Z',
  version: 'v',
})

describe('agruparProcedimientos', () => {
  it('ciclos, después cuentas, y al final los que no tienen ninguno', () => {
    const grupos = agruparProcedimientos([
      proc(1, null),
      proc(2, null, 'Proveedores'),
      proc(3, 'Ventas'),
      proc(4, null, 'Caja y bancos'),
      proc(5, 'Compras'),
    ])
    expect(grupos.map((g) => g.titulo)).toEqual([
      'Ciclo: Compras',
      'Ciclo: Ventas',
      'Cuenta: Caja y bancos',
      'Cuenta: Proveedores',
      'Sin ciclo ni cuenta',
    ])
    expect(grupos.map((g) => g.tipo)).toEqual(['ciclo', 'ciclo', 'cuenta', 'cuenta', 'ninguno'])
  })

  it('una cuenta escrita de dos formas es un solo grupo, con el nombre de la primera', () => {
    const [grupo, ...resto] = agruparProcedimientos([proc(1, null, 'Cuentas por cobrar'), proc(2, null, 'cuentas  por cobrár')])
    expect(resto).toEqual([])
    expect(grupo!.titulo).toBe('Cuenta: Cuentas por cobrar')
    expect(grupo!.procedimientos.map((p) => p.id)).toEqual([1, 2])
  })

  it('un ciclo y una cuenta con el mismo nombre quedan aparte', () => {
    expect(agruparProcedimientos([proc(1, 'Inventarios'), proc(2, null, 'Inventarios')]).map((g) => g.titulo)).toEqual([
      'Ciclo: Inventarios',
      'Cuenta: Inventarios',
    ])
  })
})

describe('cuentasConocidas', () => {
  it('junta las de la 4.1 y las usadas, sin repetir y en orden', () => {
    expect(cuentasConocidas(['Inventarios', 'Cuentas por cobrar'], ['inventarios', null, '  Caja   y bancos ', ''])).toEqual([
      'Caja y bancos',
      'Cuentas por cobrar',
      'Inventarios',
    ])
  })
})

describe('sugerenciaUbicada', () => {
  it('con el ciclo de su riesgo o con una cuenta, sí; sin ninguno, no', () => {
    expect(sugerenciaUbicada({ cicloId: 5, cuenta: null })).toBe(true)
    expect(sugerenciaUbicada({ cicloId: null, cuenta: 'Provisiones' })).toBe(true)
    expect(sugerenciaUbicada({ cicloId: null, cuenta: '  ' })).toBe(false)
    expect(sugerenciaUbicada({ cicloId: null, cuenta: null })).toBe(false)
  })
})
