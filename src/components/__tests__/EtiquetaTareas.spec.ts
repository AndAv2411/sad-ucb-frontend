import { describe, expect, it } from 'vitest'
import { mount } from '@vue/test-utils'
import EtiquetaTareas from '@/components/EtiquetaTareas.vue'

/** La etiqueta de tareas pendientes de un proyecto o una sub-fase (B5, 2026-10-06): siempre en palabras, no solo en color. */
describe('EtiquetaTareas', () => {
  it('dice cuántas y cuántas vencidas, en rojo si hay alguna', () => {
    const w = mount(EtiquetaTareas, { props: { conteo: { total: 3, vencidas: 1 } } })
    expect(w.text()).toBe('3 pendientes · 1 vencido')
    expect(w.classes()).toContain('con-vencidas')
  })

  it('sin vencidas, sin el rojo', () => {
    const w = mount(EtiquetaTareas, { props: { conteo: { total: 1, vencidas: 0 } } })
    expect(w.text()).toBe('1 pendiente')
    expect(w.classes()).not.toContain('con-vencidas')
  })

  it('corta, solo el número a la vista y la frase para el lector de pantalla', () => {
    const w = mount(EtiquetaTareas, { props: { conteo: { total: 2, vencidas: 0 }, corta: true } })
    expect(w.find('[aria-hidden="true"]:not(i)').text()).toBe('2')
    expect(w.find('.sr-only').text()).toBe('Tienes 2 pendientes')
    expect(w.attributes('title')).toBe('Tienes 2 pendientes')
  })
})
