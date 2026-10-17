import { describe, expect, it } from 'vitest'
import { faltaJustificarNivel, textosDelRiesgo } from '@/lib/riesgo'

const vacio = { justificacionNivel: null, estrategiaControl: null, comentarios: null }

describe('textosDelRiesgo', () => {
  it('devuelve los escritos en orden, recortados, y omite los vacíos o en blanco', () => {
    const t = textosDelRiesgo({ justificacionNivel: '  Ventas es la cuenta más grande. ', estrategiaControl: '   ', comentarios: 'Pedir el detalle.' })
    expect(t.map((x) => [x.clave, x.valor])).toEqual([
      ['justificacionNivel', 'Ventas es la cuenta más grande.'],
      ['comentarios', 'Pedir el detalle.'],
    ])
    expect(t[0]!.etiqueta).toBe('Por qué ese nivel')
  })

  it('sin textos devuelve una lista vacía', () => {
    expect(textosDelRiesgo(vacio)).toEqual([])
  })
})

describe('faltaJustificarNivel', () => {
  it('marca un riesgo puntuado sin justificación', () => {
    expect(faltaJustificarNivel({ impacto: 4, probabilidad: 3, justificacionNivel: null })).toBe(true)
    expect(faltaJustificarNivel({ impacto: 4, probabilidad: 3, justificacionNivel: '  ' })).toBe(true)
  })

  it('no marca uno justificado ni uno todavía sin puntuar', () => {
    expect(faltaJustificarNivel({ impacto: 4, probabilidad: 3, justificacionNivel: 'La cuenta más grande.' })).toBe(false)
    expect(faltaJustificarNivel({ impacto: 4, probabilidad: null, justificacionNivel: null })).toBe(false)
    expect(faltaJustificarNivel({ impacto: null, probabilidad: null, justificacionNivel: null })).toBe(false)
  })
})
