import { describe, expect, it } from 'vitest'
import {
  agruparPorDescripcion,
  avisoBorradoIa,
  esEnlaceSeguro,
  estadoIaVisible,
  textoUsosIa,
  SIN_CATEGORIA,
  tieneFragmentosIa,
  urlIncrustable,
} from '@/lib/diccionario'
import type { DocumentoDiccionario } from '@/api/diccionario'

function doc(parcial: Partial<DocumentoDiccionario>): DocumentoDiccionario {
  return {
    id: 1,
    categoria: 'DOCUMENTO',
    nombre: 'Doc',
    descripcion: null,
    detalle: null,
    url: '/api/v1/diccionario/1/download',
    subidoPor: 1,
    subidoEn: '2026-09-08T12:00:00Z',
    admiteIa: true,
    estadoIa: null,
    fragmentosIa: null,
    usosIa: [],
    ...parcial,
  }
}

describe('lib/diccionario · esEnlaceSeguro', () => {
  it('acepta http y https', () => {
    expect(esEnlaceSeguro('https://www.youtube.com/watch?v=abc')).toBe(true)
    expect(esEnlaceSeguro('http://ejemplo.edu.bo/video')).toBe(true)
  })

  /**
   * La razón de existir de la función: `v-bind:href` no sanea nada, así que una
   * url guardada con este esquema ejecutaría código al hacer clic.
   */
  it('rechaza javascript: y data:', () => {
    expect(esEnlaceSeguro('javascript:alert(1)')).toBe(false)
    expect(esEnlaceSeguro('data:text/html,<script>alert(1)</script>')).toBe(false)
  })

  it('rechaza lo que no es una url absoluta, y lo vacío', () => {
    expect(esEnlaceSeguro('www.youtube.com/watch?v=abc')).toBe(false)
    expect(esEnlaceSeguro('')).toBe(false)
    expect(esEnlaceSeguro(null)).toBe(false)
    expect(esEnlaceSeguro(undefined)).toBe(false)
  })
})

describe('lib/diccionario · urlIncrustable', () => {
  it('reconoce las tres formas de pegar un enlace de YouTube', () => {
    const esperado = 'https://www.youtube-nocookie.com/embed/dQw4w9WgXcQ'
    expect(urlIncrustable('https://www.youtube.com/watch?v=dQw4w9WgXcQ')).toBe(esperado)
    expect(urlIncrustable('https://youtu.be/dQw4w9WgXcQ')).toBe(esperado)
    expect(urlIncrustable('https://www.youtube.com/shorts/dQw4w9WgXcQ')).toBe(esperado)
  })

  it('conserva el id aunque el enlace traiga parámetros de más', () => {
    expect(urlIncrustable('https://www.youtube.com/watch?v=abc123&t=42s&list=PL1')).toBe(
      'https://www.youtube-nocookie.com/embed/abc123',
    )
  })

  it('reconoce Vimeo y Google Drive', () => {
    expect(urlIncrustable('https://vimeo.com/76979871')).toBe(
      'https://player.vimeo.com/video/76979871',
    )
    expect(urlIncrustable('https://drive.google.com/file/d/1AbC_dEf/view?usp=sharing')).toBe(
      'https://drive.google.com/file/d/1AbC_dEf/preview',
    )
  })

  /**
   * Un `<iframe>` a un dominio arbitrario es código de terceros corriendo
   * dentro de la app: lo desconocido se degrada a enlace externo, no se incrusta.
   */
  it('devuelve null para un proveedor que no se reconoce', () => {
    expect(urlIncrustable('https://ejemplo.edu.bo/mi-video.mp4')).toBeNull()
  })

  it('devuelve null para un enlace inseguro, sin pasar por el reconocimiento', () => {
    expect(urlIncrustable('javascript:alert(1)')).toBeNull()
  })

  it('devuelve null si el proveedor es conocido pero falta el id', () => {
    expect(urlIncrustable('https://www.youtube.com/')).toBeNull()
    expect(urlIncrustable('https://vimeo.com/canal/algo')).toBeNull()
  })
})

describe('lib/diccionario · agruparPorDescripcion', () => {
  it('junta las entradas que comparten descripción', () => {
    const grupos = agruparPorDescripcion([
      doc({ id: 1, nombre: 'A', descripcion: 'Plantillas MPA' }),
      doc({ id: 2, nombre: 'B', descripcion: 'Normativa' }),
      doc({ id: 3, nombre: 'C', descripcion: 'Plantillas MPA' }),
    ])
    expect(grupos.map((g) => g.titulo)).toEqual(['Normativa', 'Plantillas MPA'])
    expect(grupos[1]!.documentos.map((d) => d.nombre)).toEqual(['A', 'C'])
  })

  /** Sin normalizar, un espacio de más partiría el grupo en dos. */
  it('ignora mayúsculas y espacios sobrantes, y muestra el título de la primera aparición', () => {
    const grupos = agruparPorDescripcion([
      doc({ id: 1, descripcion: 'Plantillas MPA' }),
      doc({ id: 2, descripcion: 'plantillas mpa ' }),
    ])
    expect(grupos).toHaveLength(1)
    expect(grupos[0]!.titulo).toBe('Plantillas MPA')
    expect(grupos[0]!.documentos).toHaveLength(2)
  })

  it('manda lo que no tiene descripción al final, no al principio', () => {
    const grupos = agruparPorDescripcion([
      doc({ id: 1, descripcion: null }),
      doc({ id: 2, descripcion: '   ' }),
      doc({ id: 3, descripcion: 'Zeta' }),
      doc({ id: 4, descripcion: 'Alfa' }),
    ])
    expect(grupos.map((g) => g.titulo)).toEqual(['Alfa', 'Zeta', SIN_CATEGORIA])
    expect(grupos[grupos.length - 1]!.documentos).toHaveLength(2)
  })

  it('con la lista vacía devuelve cero grupos', () => {
    expect(agruparPorDescripcion([])).toEqual([])
  })
})

describe('lib/diccionario · estadoIaVisible', () => {
  it('null si el documento no está en la base de la IA', () => {
    expect(estadoIaVisible(doc({ estadoIa: null }))).toBeNull()
  })

  it('indexado: etiqueta de éxito con la cantidad de fragmentos', () => {
    expect(estadoIaVisible(doc({ estadoIa: 'INDEXADO', fragmentosIa: 42 }))).toEqual({
      etiqueta: 'En la base de la IA',
      severidad: 'success',
      detalle: '42 fragmentos',
    })
    expect(estadoIaVisible(doc({ estadoIa: 'INDEXADO', fragmentosIa: 1 }))?.detalle).toBe(
      '1 fragmento',
    )
  })

  it('indexando: informativo y sin detalle', () => {
    expect(estadoIaVisible(doc({ estadoIa: 'INDEXANDO' }))).toEqual({
      etiqueta: 'Indexando…',
      severidad: 'info',
      detalle: null,
    })
  })

  /** Sin fragmentos previos, la indexación fallida deja al documento fuera de la base. */
  it('un error sin fragmentos es un error de verdad', () => {
    expect(estadoIaVisible(doc({ estadoIa: 'ERROR', fragmentosIa: null }))?.severidad).toBe(
      'danger',
    )
  })

  /** Con fragmentos, la IA sigue con la versión anterior: no es lo mismo que no estar. */
  it('un error con fragmentos avisa que sigue la versión anterior', () => {
    const estado = estadoIaVisible(doc({ estadoIa: 'ERROR', fragmentosIa: 42 }))
    expect(estado?.severidad).toBe('warn')
    expect(estado?.detalle).toBe('la IA sigue usando la versión anterior (42 fragmentos)')
  })
})

describe('tieneFragmentosIa y avisoBorradoIa', () => {
  const doc = (id: number, estadoIa: 'INDEXANDO' | 'INDEXADO' | 'ERROR' | null, fragmentosIa: number | null) => ({
    id,
    estadoIa,
    fragmentosIa,
  })

  it('tienen fragmentos los incorporados, los que se reindexan y los que fallaron conservando los anteriores', () => {
    expect(tieneFragmentosIa(doc(1, 'INDEXADO', 10))).toBe(true)
    expect(tieneFragmentosIa(doc(2, 'INDEXANDO', null))).toBe(true)
    expect(tieneFragmentosIa(doc(3, 'ERROR', 5))).toBe(true)
    expect(tieneFragmentosIa(doc(4, 'ERROR', null))).toBe(false)
    expect(tieneFragmentosIa(doc(5, null, null))).toBe(false)
  })

  it('al borrar, avisa que sale de la base y si era el único', () => {
    const todos = [doc(1, 'INDEXADO', 10), doc(2, 'ERROR', 5), doc(3, null, null)]
    expect(avisoBorradoIa(todos[0]!, todos)).toBe(' También sale de la base de conocimientos de la IA.')
    expect(avisoBorradoIa(todos[0]!, [todos[0]!, todos[2]!])).toContain('es el único que tiene')
    expect(avisoBorradoIa(todos[2]!, todos)).toBe('')
  })
})

/** A qué sugerencias de la IA está limitado un documento (V60). */
describe('textoUsosIa', () => {
  const catalogo = [
    { codigo: 'RIESGOS', etiqueta: 'Riesgos (4.3)' },
    { codigo: 'PROCEDIMIENTOS', etiqueta: 'Programa de auditoría (5.3)' },
    { codigo: 'ASUNTOS_CLAVE', etiqueta: 'Asuntos clave (5.1)' },
  ]
  it('sin límite, nada; con uno o varios, sus nombres; un código desconocido, tal cual', () => {
    expect(textoUsosIa([], catalogo)).toBeNull()
    expect(textoUsosIa(['ASUNTOS_CLAVE'], catalogo)).toBe('Asuntos clave (5.1)')
    expect(textoUsosIa(['RIESGOS', 'PROCEDIMIENTOS'], catalogo)).toBe('Riesgos (4.3) y Programa de auditoría (5.3)')
    expect(textoUsosIa(['EJECUCION'], catalogo)).toBe('EJECUCION')
  })
})
