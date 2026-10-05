import { describe, expect, it } from 'vitest'
import {
  apartadoDe,
  avanceDeFicha,
  contenidoDe,
  estadoApartado,
  huellaDe,
  idApartado,
  listaConTexto,
  textoDeAvance,
  tieneTexto,
  type EstadoApartado,
} from '@/lib/ficha'

/** Las fichas de texto por apartados (1.1 a 2.1, 2026-10-04): qué cuenta como escrito, la huella y el avance. */
describe('lib/ficha', () => {
  it('un texto cuenta como escrito si tiene algo más que espacios', () => {
    expect(tieneTexto('Comercio mayorista')).toBe(true)
    expect(tieneTexto('   \n ')).toBe(false)
    expect(tieneTexto('')).toBe(false)
    expect(tieneTexto(null)).toBe(false)
  })

  it('una lista cuenta si al menos una fila tiene escrito lo que la identifica', () => {
    const filas = [{ nombre: ' ' }, { nombre: 'Luis Quispe' }]
    expect(listaConTexto(filas, (f) => f.nombre)).toBe(true)
    expect(listaConTexto([{ nombre: '' }], (f) => f.nombre)).toBe(false)
    expect(listaConTexto([], (f: { nombre: string }) => f.nombre)).toBe(false)
  })

  /** Un espacio al final o una fila en blanco no son un cambio; una palabra distinta, sí. */
  it('el contenido para la huella ignora espacios en las puntas y partes vacías', () => {
    expect(contenidoDe(['  Ley 393 ', '', null, 'ASFI'])).toBe('Ley 393\nASFI')
    expect(huellaDe(contenidoDe(['Ley 393 ']))).toBe(huellaDe(contenidoDe(['Ley 393'])))
    expect(huellaDe('Ley 393')).not.toBe(huellaDe('Ley 394'))
    expect(huellaDe('')).toMatch(/^[0-9a-f]{8}$/)
  })

  /** Pedido del autor: completo lo decide una persona con el botón, y deja de valer si el contenido cambia. */
  it('completo solo con una marca que coincide con lo que hay escrito', () => {
    const h = huellaDe('texto')
    expect(estadoApartado(false, null, h)).toEqual({ estado: 'pendiente', cambiado: false })
    expect(estadoApartado(true, null, h)).toEqual({ estado: 'redactando', cambiado: false })
    expect(estadoApartado(true, { huella: h }, h)).toEqual({ estado: 'completo', cambiado: false })
    expect(estadoApartado(true, { huella: huellaDe('otro') }, h)).toEqual({ estado: 'redactando', cambiado: true })
    // Si se borró todo, no hay nada que marcar, aunque quede una marca vieja.
    expect(estadoApartado(false, { huella: h }, huellaDe(''))).toEqual({ estado: 'pendiente', cambiado: false })
  })

  it('el avance cuenta solo los completos', () => {
    const estados: EstadoApartado[] = ['completo', 'redactando', 'completo', 'pendiente']
    expect(avanceDeFicha(estados.map((estado) => ({ estado })))).toEqual({ hechos: 2, total: 4, proporcion: 0.5 })
    expect(avanceDeFicha([])).toEqual({ hechos: 0, total: 0, proporcion: 0 })
  })

  it('el texto del avance, y cuando están todos', () => {
    expect(textoDeAvance({ hechos: 4, total: 6 })).toBe('4 de 6 apartados completos')
    expect(textoDeAvance({ hechos: 0, total: 1 })).toBe('0 de 1 apartado completo')
    expect(textoDeAvance({ hechos: 3, total: 3 })).toBe('Los 3 apartados están completos')
  })

  it('el apartado de un elemento es la sección que lo contiene', () => {
    const seccion = document.createElement('section')
    seccion.className = 'apartado-ficha'
    seccion.id = idApartado('sectorEconomico')
    const campo = document.createElement('textarea')
    seccion.append(campo)
    document.body.append(seccion)

    expect(apartadoDe(campo)).toBe('apartado-sectorEconomico')
    expect(apartadoDe(document.body)).toBeNull()
    expect(apartadoDe(null)).toBeNull()
    seccion.remove()
  })
})
