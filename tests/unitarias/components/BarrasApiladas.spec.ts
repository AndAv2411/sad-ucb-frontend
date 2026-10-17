import { describe, expect, it } from 'vitest'
import { mount } from '@vue/test-utils'
import BarrasApiladas from '@/components/graficos/BarrasApiladas.vue'
import { SERIES_NIVEL, type FilaGrafico } from '@/lib/indicadores'

/**
 * El gráfico de barras propio (B3, 2026-10-05). Lo que se fija es lo que lo vuelve accesible y legible, no el dibujo:
 * la leyenda solo con lo que aparece, cada fila dicha en palabras, la tabla con los mismos números, y la escala común.
 */
const filas: FilaGrafico[] = [
  { clave: 'ventas', etiqueta: 'Ventas', valores: { ALTO: 2, BAJO: 1 } },
  { clave: 'compras', etiqueta: 'Compras', valores: { MODERADO: 1 } },
]
const montar = (extra = {}) =>
  mount(BarrasApiladas, {
    props: { titulo: 'Riesgos por ciclo', series: SERIES_NIVEL, filas, unidad: ['riesgo', 'riesgos'], ...extra },
  })

describe('BarrasApiladas', () => {
  it('la leyenda trae solo las series que aparecen, con su total', () => {
    const leyenda = montar().find('.grafico-leyenda').text()
    expect(leyenda).toContain('Alto 2')
    expect(leyenda).toContain('Moderado 1')
    expect(leyenda).not.toContain('Sin calcular')
  })

  it('cada fila, dicha en palabras para el lector de pantalla', () => {
    const textos = montar().findAll('.sr-only').map((s) => s.text())
    expect(textos).toContain('Ventas, 3 riesgos: 1 Bajo, 2 Alto')
    expect(textos).toContain('Compras, 1 riesgo: 1 Moderado')
  })

  it('las barras comparten la escala: la fila más larga llega al borde', () => {
    const anchos = montar()
      .findAll('.grafico-tramo')
      .map((t) => (t.element as HTMLElement).style.width)
    // Ventas suma 3 (el máximo): 1/3 y 2/3; Compras suma 1: un tercio.
    expect(anchos.map((a) => Math.round(parseFloat(a)))).toEqual([33, 67, 33])
  })

  it('«Ver tabla» muestra los mismos números', async () => {
    const w = montar()
    await w.find('.grafico-alternar').trigger('click')
    const tabla = w.find('table')
    expect(tabla.exists()).toBe(true)
    expect(tabla.text()).toContain('Ventas')
    expect(w.findAll('tbody tr')[0]!.findAll('td').map((td) => td.text())).toEqual(['1', '0', '2', '3'])
    expect(w.find('.grafico-alternar').attributes('aria-pressed')).toBe('true')
  })

  it('sin datos, lo dice', () => {
    const w = montar({ filas: [{ clave: 'x', etiqueta: 'X', valores: {} }], vacio: 'Nada todavía.' })
    expect(w.text()).toBe('Nada todavía.')
  })

  it('los valores con su formato', () => {
    const w = montar({ formato: (v: number) => `Bs ${v},00` })
    expect(w.find('.grafico-total').text()).toBe('Bs 3,00')
  })
})
