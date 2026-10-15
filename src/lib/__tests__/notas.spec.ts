import { describe, expect, it } from 'vitest'
import {
  contarTareasPor,
  deQuienParaQuien,
  devolucionVigente,
  pendientesParaMi,
  separarNotas,
  textoConteoTareas,
  textoEvento,
  vencimiento,
} from '@/lib/notas'
import type { Nota, NotaEvento } from '@/api/notas'

/** Notas y tareas por sub-fase (B5, V49). */
const HOY = new Date(2026, 9, 6)
let siguiente = 1
const nota = (extra: Partial<Nota> = {}): Nota => ({
  id: siguiente++,
  faseId: 5,
  autorId: 1,
  autorNombre: 'Ana Quispe',
  destinatarioId: 2,
  destinatarioNombre: 'Bruno Gerente',
  texto: 'Revisar',
  fechaLimite: null,
  lista: false,
  listaEn: null,
  creadaEn: '2026-10-06T10:00:00Z',
  version: 'v',
  escritaPorMi: false,
  paraMi: true,
  proyectoId: null,
  proyectoNombre: null,
  faseCodigo: null,
  faseNombre: null,
  historial: [],
  ...extra,
})

describe('vencimiento', () => {
  it('sin fecha o ya lista, no vence', () => {
    expect(vencimiento(nota(), HOY)).toBeNull()
    expect(vencimiento(nota({ fechaLimite: '2026-10-01', lista: true }), HOY)).toBeNull()
  })

  it('vencida, hoy, mañana, en pocos días y en plazo', () => {
    expect(vencimiento(nota({ fechaLimite: '2026-10-05' }), HOY)).toEqual({ estado: 'vencida', texto: 'Venció el 05/10/2026' })
    expect(vencimiento(nota({ fechaLimite: '2026-10-06' }), HOY)).toEqual({ estado: 'hoy', texto: 'Vence hoy' })
    expect(vencimiento(nota({ fechaLimite: '2026-10-07' }), HOY)).toEqual({ estado: 'pronto', texto: 'Vence mañana' })
    expect(vencimiento(nota({ fechaLimite: '2026-10-09' }), HOY)).toEqual({ estado: 'pronto', texto: 'Vence en 3 días' })
    expect(vencimiento(nota({ fechaLimite: '2026-10-10' }), HOY)).toEqual({ estado: 'en-plazo', texto: 'Vence el 10/10/2026' })
  })

  /** La fecha es de calendario: no se corre un día en UTC-4 (lib/fecha). */
  it('compara días de calendario, sin correrse por la zona', () => {
    expect(vencimiento(nota({ fechaLimite: '2026-10-06' }), new Date(2026, 9, 6))?.estado).toBe('hoy')
  })
})

describe('deQuienParaQuien', () => {
  it('desde quien mira', () => {
    expect(deQuienParaQuien(nota({ escritaPorMi: true, paraMi: true }))).toBe('Nota personal')
    expect(deQuienParaQuien(nota({ escritaPorMi: false, paraMi: true }))).toBe('De Ana Quispe, para ti')
    expect(deQuienParaQuien(nota({ escritaPorMi: true, paraMi: false }))).toBe('De ti, para Bruno Gerente')
  })
})

describe('separarNotas y pendientesParaMi', () => {
  it('las pendientes, primero las que vencen antes; las sin fecha al final, en el orden en que llegan', () => {
    const sinFecha1 = nota()
    const tarde = nota({ fechaLimite: '2026-12-01' })
    const sinFecha2 = nota()
    const pronto = nota({ fechaLimite: '2026-10-08' })
    expect(separarNotas([sinFecha1, tarde, sinFecha2, pronto]).abiertas).toEqual([pronto, tarde, sinFecha1, sinFecha2])
  })

  it('las abiertas primero; el número cuenta solo las abiertas que me toca hacer', () => {
    const a = nota()
    const b = nota({ lista: true })
    const c = nota({ paraMi: false, escritaPorMi: true })
    expect(separarNotas([b, a, c])).toEqual({ abiertas: [a, c], listas: [b] })
    expect(pendientesParaMi([a, b, c])).toBe(1)
  })
})

describe('contarTareasPor', () => {
  it('agrupa por proyecto o por sub-fase y cuenta las vencidas', () => {
    const tareas = [
      nota({ proyectoId: 7, faseId: 30, fechaLimite: '2026-10-01' }),
      nota({ proyectoId: 7, faseId: 31 }),
      nota({ proyectoId: 8, faseId: 40, fechaLimite: '2026-12-01' }),
    ]
    expect(contarTareasPor(tareas, 'proyectoId', HOY)).toEqual(
      new Map([
        [7, { total: 2, vencidas: 1 }],
        [8, { total: 1, vencidas: 0 }],
      ]),
    )
    expect(contarTareasPor(tareas, 'faseId', HOY).get(30)).toEqual({ total: 1, vencidas: 1 })
  })

  it('en palabras, en singular y en plural', () => {
    expect(textoConteoTareas({ total: 1, vencidas: 0 })).toBe('1 pendiente')
    expect(textoConteoTareas({ total: 3, vencidas: 1 })).toBe('3 pendientes · 1 vencido')
    expect(textoConteoTareas({ total: 4, vencidas: 2 })).toBe('4 pendientes · 2 vencidos')
  })
})

/** Devolver y reasignar (V51). Las horas, a mediodía: la fecha no cambia con la zona (la CI corre en UTC). */
const evento = (extra: Partial<NotaEvento> = {}): NotaEvento => ({
  tipo: 'DEVUELTA',
  motivo: 'Falta la ASFI',
  deNombre: 'Bruno Gerente',
  aNombre: 'Bruno Gerente',
  actorNombre: 'Ana Quispe',
  creadoEn: '2026-10-06T16:00:00Z',
  ...extra,
})

describe('textoEvento', () => {
  it('devuelta, devuelta y pasada, y reasignada', () => {
    expect(textoEvento(evento())).toBe('Devuelta por Ana Quispe el 06/10/2026')
    expect(textoEvento(evento({ aNombre: 'Carla Socia' }))).toBe(
      'Devuelta por Ana Quispe y pasada de Bruno Gerente a Carla Socia el 06/10/2026',
    )
    expect(textoEvento(evento({ tipo: 'REASIGNADA', aNombre: 'Carla Socia' }))).toBe(
      'Reasignada por Ana Quispe de Bruno Gerente a Carla Socia el 06/10/2026',
    )
  })
})

describe('devolucionVigente', () => {
  it('la última vuelta, si fue una devolución y la tarea sigue pendiente', () => {
    const devuelta = evento()
    expect(devolucionVigente(nota({ historial: [devuelta] }))).toBe(devuelta)
    expect(devolucionVigente(nota({ historial: [devuelta], lista: true }))).toBeNull()
    expect(devolucionVigente(nota({ historial: [devuelta, evento({ tipo: 'REASIGNADA' })] }))).toBeNull()
    expect(devolucionVigente(nota())).toBeNull()
  })
})
