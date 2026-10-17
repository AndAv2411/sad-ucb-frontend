import { describe, expect, it } from 'vitest'
import { marcasDeMes, periodoCompleto, ubicarEnCronograma } from '@/lib/cronograma'

const d = (a: number, m: number, dia: number) => new Date(a, m - 1, dia)

/** El cronograma de 2.2 (2026-10-04): dónde va cada barra, con los días contados inclusive. */
describe('lib/cronograma', () => {
  it('sin ningún periodo con sus fechas, no hay nada que dibujar', () => {
    expect(
      ubicarEnCronograma([
        { clave: 'encargo', etiqueta: 'Encargo', inicio: d(2026, 3, 1), fin: null },
        { clave: 'reunion', etiqueta: 'Reunión', inicio: null, hito: true },
      ]),
    ).toBeNull()
  })

  it('un rango al revés no se dibuja; un hito con su fecha, sí', () => {
    expect(periodoCompleto({ clave: 'a', etiqueta: 'A', inicio: d(2026, 3, 2), fin: d(2026, 3, 1) })).toBe(false)
    expect(periodoCompleto({ clave: 'r', etiqueta: 'R', inicio: d(2026, 3, 2), hito: true })).toBe(true)
  })

  it('el encargo ocupa todo y el trabajo de campo, su parte', () => {
    // Del 01/03 al 30/03: 30 días. El campo, del 11/03 al 20/03: 10 días que empiezan en el día 10.
    const c = ubicarEnCronograma([
      { clave: 'encargo', etiqueta: 'Encargo', inicio: d(2026, 3, 1), fin: d(2026, 3, 30) },
      { clave: 'campo', etiqueta: 'Campo', inicio: d(2026, 3, 11), fin: d(2026, 3, 20) },
    ])!
    expect(c.desde).toEqual(d(2026, 3, 1))
    expect(c.hasta).toEqual(d(2026, 3, 30))
    expect(c.tramos[0]).toMatchObject({ izquierda: 0, ancho: 100 })
    expect(c.tramos[1]!.izquierda).toBeCloseTo((10 / 30) * 100)
    expect(c.tramos[1]!.ancho).toBeCloseTo((10 / 30) * 100)
  })

  it('el hito va al centro de su día, y puede caer fuera del encargo', () => {
    const c = ubicarEnCronograma([
      { clave: 'encargo', etiqueta: 'Encargo', inicio: d(2026, 3, 1), fin: d(2026, 3, 9) },
      { clave: 'reunion', etiqueta: 'Reunión', inicio: d(2026, 3, 10), hito: true },
    ])!
    // Diez días en total: la reunión, en el décimo, va a 9,5 / 10.
    expect(c.hasta).toEqual(d(2026, 3, 10))
    expect(c.tramos[1]).toMatchObject({ hito: true, ancho: 0 })
    expect(c.tramos[1]!.izquierda).toBeCloseTo(95)
  })

  it('las marcas de mes: un comienzo de mes cada una, enero con el año, y a lo sumo ocho', () => {
    const corto = marcasDeMes(d(2026, 11, 2), d(2027, 2, 15), 106)
    expect(corto.map((m) => m.etiqueta)).toEqual(['dic', '2027', 'feb'])
    expect(corto[0]!.posicion).toBeCloseTo((29 / 106) * 100)

    const largo = marcasDeMes(d(2026, 1, 1), d(2028, 12, 31), 1096)
    expect(largo.length).toBeLessThanOrEqual(8)
  })
})
