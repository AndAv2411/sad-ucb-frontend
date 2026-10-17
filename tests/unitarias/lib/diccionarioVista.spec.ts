import { describe, expect, it } from 'vitest'
import {
  contarPorVista,
  filtrarDiccionario,
  proveedorDeVideo,
  usadoPorIa,
} from '@/lib/diccionario'
import { partirPorCoincidencia } from '@/lib/resaltado'
import type { DocumentoDiccionario } from '@/api/diccionario'

/** La vista de biblioteca del diccionario (2026-10-02): filtros con conteo, resaltado y portada de los videos. */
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

const nia = doc({ id: 1, nombre: 'NIA 315', descripcion: 'NIA', estadoIa: 'INDEXADO', fragmentosIa: 336 })
const plantilla = doc({ id: 2, nombre: 'Plantilla MPA', descripcion: 'Plantillas', detalle: 'Para la 5.2' })
const video = doc({ id: 3, nombre: 'Tutorial', categoria: 'VIDEO', url: 'https://youtu.be/abc', admiteIa: false })
const todos = [nia, plantilla, video]

describe('lib/diccionario · vista de biblioteca', () => {
  /** Un fallo al reindexar no saca al documento de la IA: sigue usando la versión anterior. */
  it('la IA usa lo indexado y lo que falló al reindexar con fragmentos', () => {
    expect(usadoPorIa(nia)).toBe(true)
    expect(usadoPorIa(doc({ estadoIa: 'ERROR', fragmentosIa: 10 }))).toBe(true)
    expect(usadoPorIa(doc({ estadoIa: 'ERROR', fragmentosIa: null }))).toBe(false)
    expect(usadoPorIa(doc({ estadoIa: 'INDEXANDO' }))).toBe(false)
    expect(usadoPorIa(plantilla)).toBe(false)
  })

  it('cuenta cada vista', () => {
    expect(contarPorVista(todos)).toEqual({ TODO: 3, DOCUMENTO: 2, VIDEO: 1, IA: 1 })
  })

  it('filtra por vista y por texto en nombre, sección y detalle', () => {
    expect(filtrarDiccionario(todos, 'VIDEO', '').map((d) => d.id)).toEqual([3])
    expect(filtrarDiccionario(todos, 'IA', '').map((d) => d.id)).toEqual([1])
    expect(filtrarDiccionario(todos, 'TODO', 'plantillas').map((d) => d.id)).toEqual([2])
    expect(filtrarDiccionario(todos, 'TODO', ' 5.2 ').map((d) => d.id)).toEqual([2])
    expect(filtrarDiccionario(todos, 'DOCUMENTO', 'tutorial')).toEqual([])
  })

  it('parte el texto donde coincide lo buscado, sin distinguir mayúsculas', () => {
    expect(partirPorCoincidencia('NIA 315 y nia 320', 'nia')).toEqual([
      { texto: 'NIA', coincide: true },
      { texto: ' 315 y ', coincide: false },
      { texto: 'nia', coincide: true },
      { texto: ' 320', coincide: false },
    ])
    expect(partirPorCoincidencia('Plantilla', '  ')).toEqual([{ texto: 'Plantilla', coincide: false }])
    expect(partirPorCoincidencia('Plantilla', 'xyz')).toEqual([{ texto: 'Plantilla', coincide: false }])
  })

  it('reconoce el sitio del video, y nada si el enlace no es seguro', () => {
    expect(proveedorDeVideo('https://www.youtube.com/watch?v=abc')).toBe('YouTube')
    expect(proveedorDeVideo('https://youtu.be/abc')).toBe('YouTube')
    expect(proveedorDeVideo('https://vimeo.com/123')).toBe('Vimeo')
    expect(proveedorDeVideo('https://drive.google.com/file/d/x/view')).toBe('Google Drive')
    expect(proveedorDeVideo('https://ejemplo.edu.bo/v')).toBeNull()
    expect(proveedorDeVideo('javascript:alert(1)')).toBeNull()
  })
})
