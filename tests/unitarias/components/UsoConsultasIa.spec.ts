import { describe, expect, it } from 'vitest'
import { mount } from '@vue/test-utils'
import UsoConsultasIa from '@/components/fase/UsoConsultasIa.vue'

describe('UsoConsultasIa', () => {
  const texto = (uso?: { usadas: number; limite: number; restantes: number }) =>
    mount(UsoConsultasIa, { props: { uso } }).text()

  it('dice cuántas quedan de cuántas', () => {
    expect(texto({ usadas: 3, limite: 10, restantes: 7 })).toContain('Quedan 7 de 10 consultas a la IA')
  })

  it('usa el singular con la última', () => {
    expect(texto({ usadas: 9, limite: 10, restantes: 1 })).toContain('Queda 1 de 10')
  })

  it('avisa cuando se agotaron', () => {
    expect(texto({ usadas: 10, limite: 10, restantes: 0 })).toContain('ya usó sus 10 consultas')
  })

  it('no muestra nada sin límite ni mientras carga', () => {
    expect(texto({ usadas: 40, limite: 0, restantes: 0 })).toBe('')
    expect(texto()).toBe('')
  })
})
