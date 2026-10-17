import { describe, expect, it } from 'vitest'
import { archivosParaVincular, completitudDe, numerosDeHallazgo, resumenRevision, titularDe } from '@/lib/hallazgos'
import type { Evidencia } from '@/api/evidencias'
import type { FaseResumen } from '@/api/fases'
import type { HallazgoCampos } from '@/api/hallazgos'

/** La tarjeta de un hallazgo guardado (2026-10-02). */
const vacio: HallazgoCampos = { condicion: null, criterio: null, causa: null, efecto: null, recomendacion: null }

describe('lib/hallazgos', () => {
  it('el titular es la primera línea de la condición', () => {
    expect(titularDe({ ...vacio, condicion: '  Inventario sin conteo físico.\nDetalle aparte.', causa: 'x' })).toBe(
      'Inventario sin conteo físico.',
    )
  })

  it('sin condición, toma el primer atributo con contenido; y recorta lo largo', () => {
    expect(titularDe({ ...vacio, causa: 'Falta de personal' })).toBe('Falta de personal')
    expect(titularDe(vacio)).toBe('')
    const largo = titularDe({ ...vacio, condicion: 'a'.repeat(300) })
    expect(largo.length).toBe(140)
    expect(largo.endsWith('…')).toBe(true)
  })

  it('cuenta los atributos llenos y dice cuáles faltan', () => {
    expect(completitudDe({ ...vacio, condicion: 'x', criterio: '  ', efecto: 'y' })).toEqual({
      llenos: 2,
      total: 5,
      faltan: ['Criterio', 'Causa', 'Recomendación'],
    })
  })

  it('numera por orden de creación, sin importar el orden de la lista', () => {
    expect([...numerosDeHallazgo([{ id: 9 }, { id: 4 }, { id: 7 }]).entries()]).toEqual([
      [4, 1],
      [7, 2],
      [9, 3],
    ])
  })
})

describe('resumen de la revisión (V64, P5)', () => {
  it('cuenta cada estado, en singular y plural, sin los que están en cero', () => {
    expect(
      resumenRevision([{ estado: 'ACEPTADO' }, { estado: 'ACEPTADO' }, { estado: 'RECHAZADO' }, { estado: 'PENDIENTE' }]),
    ).toBe('2 aceptados · 1 rechazado · 1 pendiente')
    expect(resumenRevision([{ estado: 'PENDIENTE' }, { estado: 'PENDIENTE' }])).toBe('2 pendientes')
    expect(resumenRevision([])).toBe('')
  })
})

describe('archivos para vincular a un hallazgo (V65, P6)', () => {
  const fase = (id: number, codigo: string, orden: number): FaseResumen => ({
    id,
    codigo,
    nombre: `Sub-fase ${codigo}`,
    fasePadre: Number(codigo[0]),
    orden,
    estado: null,
  })
  const archivo = (id: number, faseId: number, nombre: string, contexto: Evidencia['contexto'] = 'OTRO') =>
    ({ id, faseId, nombreArchivo: nombre, contexto }) as Evidencia
  const fases = [fase(20, '3.2', 6), fase(10, '1.1', 1)]
  const evidencias = [
    archivo(1, 10, 'Acta del directorio.pdf'),
    archivo(2, 20, 'Flujograma ventas.png', 'FLUJOGRAMA'),
    archivo(3, 20, 'Flujograma compras.png', 'FLUJOGRAMA'),
    archivo(4, 99, 'De una sub-fase que no está.pdf'),
    archivo(5, 10, 'Subido a un hallazgo.pdf', 'HALLAZGO'),
  ]

  it('por sub-fase en el orden del catálogo, sin los de hallazgos ni los ya vinculados', () => {
    const grupos = archivosParaVincular(evidencias, fases, new Set([3]))
    expect(grupos.map((g) => [g.fase.codigo, g.archivos.map((a) => a.id)])).toEqual([
      ['1.1', [1]],
      ['3.2', [2]],
    ])
  })

  it('filtra por nombre sin mayúsculas ni tildes, y deja fuera las sub-fases sin coincidencias', () => {
    expect(archivosParaVincular(evidencias, fases, new Set(), 'ACTA').map((g) => g.fase.codigo)).toEqual(['1.1'])
    expect(archivosParaVincular(evidencias, fases, new Set(), 'flujograma')[0]!.archivos).toHaveLength(2)
  })
})
