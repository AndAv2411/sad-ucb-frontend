import { describe, expect, it } from 'vitest'
import { partirObjetivos, unirObjetivos } from '@/lib/objetivos'

/**
 * Los objetivos específicos de 2.1 como lista.
 *
 * Los mismos casos de `partirObjetivos` están en `ObjetivosEspecificosTest.java`
 * del backend, que tiene su propia copia de la regla: si una cambia sin la
 * otra, el formulario y el borrador del MPA dejan de mostrar la misma lista.
 */
describe('partirObjetivos', () => {
  it('un objetivo por línea', () => {
    expect(partirObjetivos('Verificar CxC\nValuar inventarios')).toEqual([
      'Verificar CxC',
      'Valuar inventarios',
    ])
  })

  /** Los datos escritos a mano antes de la lista vienen numerados. */
  it('quita la numeración y las viñetas escritas a mano', () => {
    expect(partirObjetivos('1. Verificar CxC\n2) Valuar inventarios\n3- Revisar nómina')).toEqual([
      'Verificar CxC',
      'Valuar inventarios',
      'Revisar nómina',
    ])
    expect(partirObjetivos('- Uno\n• Dos\n* Tres\n– Cuatro')).toEqual(['Uno', 'Dos', 'Tres', 'Cuatro'])
  })

  /** Sin espacio después no es numeración: es parte del texto. */
  it('no confunde un número del texto con la numeración', () => {
    expect(partirObjetivos('1.5 % de materialidad sobre ventas')).toEqual([
      '1.5 % de materialidad sobre ventas',
    ])
    expect(partirObjetivos('2026 como año de cierre')).toEqual(['2026 como año de cierre'])
  })

  /** Partir por comas sería adivinar: "CxC, inventarios" puede ser un solo objetivo. */
  it('una línea con comas es un solo objetivo', () => {
    expect(partirObjetivos('CxC, inventarios')).toEqual(['CxC, inventarios'])
  })

  it('ignora líneas vacías y saltos de Windows', () => {
    expect(partirObjetivos('  Uno  \r\n\r\n   \nDos\n')).toEqual(['Uno', 'Dos'])
  })

  it('sin texto no hay objetivos', () => {
    expect(partirObjetivos(null)).toEqual([])
    expect(partirObjetivos('')).toEqual([])
    expect(partirObjetivos('   \n  ')).toEqual([])
  })
})

describe('unirObjetivos', () => {
  it('uno por línea, sin los vacíos', () => {
    expect(unirObjetivos(['  Verificar CxC ', '', '   ', 'Valuar inventarios'])).toBe(
      'Verificar CxC\nValuar inventarios',
    )
  })

  /** Un salto de línea adentro lo partiría en dos al volver a cargar. */
  it('aplana un objetivo pegado con saltos de línea', () => {
    expect(unirObjetivos(['Verificar\n  la existencia de CxC'])).toBe('Verificar la existencia de CxC')
  })

  it('ida y vuelta: lo que se guarda se vuelve a leer igual', () => {
    const lista = ['Verificar CxC', 'Valuar inventarios al 31/12']
    expect(partirObjetivos(unirObjetivos(lista))).toEqual(lista)
  })

  it('sin objetivos queda vacío', () => {
    expect(unirObjetivos([])).toBe('')
    expect(unirObjetivos(['', '  '])).toBe('')
  })
})
