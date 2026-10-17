import { describe, expect, it } from 'vitest'
import { CAMPOS_ASUNTO, completitudAsunto, textoCompletitud } from '@/lib/asuntosClave'

/** Asuntos clave de la 5.1 (B7, V53): qué campos faltan, en palabras. */
const asunto = (practicaEmpresa: string | null, criterioNormativo: string | null, respuestaAuditor: string | null) => ({
  practicaEmpresa,
  criterioNormativo,
  respuestaAuditor,
})

describe('completitudAsunto', () => {
  it('cuenta los escritos; en blanco cuenta como vacío', () => {
    expect(completitudAsunto(asunto('Factura', '  ', null))).toEqual({
      llenos: 1,
      faltan: ['Lo que dice la norma', 'Lo que hace el auditor'],
    })
    expect(completitudAsunto(asunto('a', 'b', 'c'))).toEqual({ llenos: 3, faltan: [] })
  })
})

describe('textoCompletitud', () => {
  it('en palabras, con «y» antes del último', () => {
    expect(textoCompletitud(asunto(null, null, null))).toBe(
      '0 de 3 campos · falta lo que hace la empresa, lo que dice la norma y lo que hace el auditor',
    )
    expect(textoCompletitud(asunto('a', null, 'c'))).toBe('2 de 3 campos · falta lo que dice la norma')
    expect(textoCompletitud(asunto('a', 'b', 'c'))).toBe('Los tres campos escritos')
  })

  it('los tres campos, en el orden de los docentes', () => {
    expect(CAMPOS_ASUNTO.map((c) => c.etiqueta)).toEqual([
      'Lo que hace la empresa',
      'Lo que dice la norma',
      'Lo que hace el auditor',
    ])
  })
})
