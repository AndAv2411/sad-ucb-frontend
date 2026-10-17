import { describe, expect, it } from 'vitest'
import { conClave, conClaves } from '@/lib/listaEditable'

/**
 * La identidad de las filas que se editan en memoria.
 *
 * Lo que hay que proteger es que **dos filas nunca compartan clave**, ni
 * siquiera cuando su contenido es idéntico: dos competidores recién agregados
 * son los dos `{ razonSocial: '' }`, y si la clave saliera del contenido Vue
 * los confundiría.
 */
describe('lib/listaEditable', () => {
  it('da una clave distinta a cada fila', () => {
    const a = conClave({ razonSocial: '' })
    const b = conClave({ razonSocial: '' })
    expect(a.claveLocal).not.toBe(b.claveLocal)
  })

  it('conserva el contenido de la fila', () => {
    expect(conClave({ nombre: 'Ana', cargo: 'Senior' })).toMatchObject({
      nombre: 'Ana',
      cargo: 'Senior',
    })
  })

  it('no reutiliza claves al sembrar una lista entera', () => {
    const filas = conClaves([{ x: 1 }, { x: 2 }, { x: 3 }])
    const claves = filas.map((f) => f.claveLocal)
    expect(new Set(claves).size).toBe(3)
  })

  /**
   * El caso que motivó todo: dos listas sembradas una tras otra (por ejemplo al
   * refetchear el formulario) no pueden repetir claves, o Vue reutilizaría los
   * nodos de la lista vieja creyendo que son los mismos elementos.
   */
  it('no repite claves entre dos siembras sucesivas', () => {
    const primera = conClaves([{ x: 1 }, { x: 2 }])
    const segunda = conClaves([{ x: 1 }, { x: 2 }])
    const todas = [...primera, ...segunda].map((f) => f.claveLocal)
    expect(new Set(todas).size).toBe(4)
  })

  it('no muta la fila original', () => {
    const original = { razonSocial: 'Alfa' }
    conClave(original)
    expect(original).not.toHaveProperty('claveLocal')
  })
})
