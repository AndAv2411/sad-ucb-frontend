import { describe, expect, it } from 'vitest'
import {
  agruparPorDescripcion,
  esEnlaceSeguro,
  SIN_CATEGORIA,
  urlIncrustable,
} from '@/lib/diccionario'
import type { DocumentoDiccionario } from '@/api/diccionario'

function doc(parcial: Partial<DocumentoDiccionario>): DocumentoDiccionario {
  return {
    id: 1,
    categoria: 'DOCUMENTO',
    nombre: 'Doc',
    descripcion: null,
    url: '/api/v1/diccionario/1/download',
    subidoPor: 1,
    subidoEn: '2026-09-08T12:00:00Z',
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
