import { describe, expect, it } from 'vitest'
import {
  aplicarOrden,
  armarCuestionario,
  avanceDelLlenado,
  destinosDelLlenado,
  textoAvance,
  disposicionDe,
  moverPregunta,
  moverSeccion,
  moverUnPaso,
  pedidoDeOrden,
} from '@/lib/cuestionario'
import type { PreguntaCuestionario, SeccionCuestionario } from '@/api/preguntasCuestionario'

/** El orden y las secciones del cuestionario de la 3.1 (V61, pedidos P3 y P4 de la presentación del 2026-10-13). */
const pregunta = (id: number, orden: number, seccionId: number | null = null, estado: PreguntaCuestionario['estado'] = 'PENDIENTE'): PreguntaCuestionario => ({
  id,
  faseId: 5,
  cicloId: 1,
  cicloNombre: 'Ventas',
  seccionId,
  orden,
  texto: `Pregunta ${id}`,
  bancoPreguntaId: null,
  sugeridoPorIa: false,
  sinRespaldoNormativo: false,
  justificacionAceptacion: null,
  fuente: null,
  estado,
  motivoRechazo: null,
  revisadoPor: null,
  revisadoPorNombre: null,
  revisadoEn: null,
  creadoPor: 1,
  creadoPorNombre: 'Ana',
  creadoEn: '2026-10-15T10:00:00Z',
  version: 'v1',
})
const seccion = (id: number, orden: number, nombre = `Sección ${id}`): SeccionCuestionario => ({
  id, faseId: 5, cicloId: 1, nombre, orden, version: 'v1',
})
const numeros = (grupos: ReturnType<typeof armarCuestionario>) =>
  grupos.map((g) => [g.seccion?.id ?? null, g.preguntas.map((i) => `${i.numero}:${i.pregunta.id}`)])

describe('armarCuestionario', () => {
  it('primero las sin sección y después cada sección en su orden, con numeración corrida', () => {
    const grupos = armarCuestionario(
      [pregunta(1, 3, 20), pregunta(2, 1, 10), pregunta(3, 2), pregunta(4, 1)],
      [seccion(20, 2), seccion(10, 1)],
    )
    expect(numeros(grupos)).toEqual([
      [null, ['1:4', '2:3']],
      [10, ['3:2']],
      [20, ['4:1']],
    ])
  })

  it('una pregunta de una sección que ya no está cuenta como sin sección', () => {
    expect(numeros(armarCuestionario([pregunta(1, 1, 99)], []))).toEqual([[null, ['1:1']]])
  })

  it('con un filtro (solo las aprobadas), numera sin huecos', () => {
    const grupos = armarCuestionario(
      [pregunta(1, 1, null, 'APROBADA'), pregunta(2, 2), pregunta(3, 3, null, 'APROBADA')],
      [],
      (p) => p.estado === 'APROBADA',
    )
    expect(numeros(grupos)).toEqual([[null, ['1:1', '2:3']]])
  })
})

describe('mover preguntas y secciones', () => {
  const base = () => disposicionDe(armarCuestionario(
    [pregunta(1, 1), pregunta(2, 2), pregunta(3, 3, 10), pregunta(4, 4, 10), pregunta(5, 5, 20)],
    [seccion(10, 1), seccion(20, 2)],
  ))

  it('arrastrar a otra sección la deja en el lugar elegido', () => {
    expect(moverPregunta(base(), 1, 10, 1)).toEqual([
      { seccionId: null, preguntas: [2] },
      { seccionId: 10, preguntas: [3, 1, 4] },
      { seccionId: 20, preguntas: [5] },
    ])
  })

  it('un paso con el teclado: dentro del grupo, y al pasar el borde, al grupo vecino', () => {
    expect(moverUnPaso(base(), 1, 1)![0]).toEqual({ seccionId: null, preguntas: [2, 1] })
    // La última sin sección baja al principio de la primera sección.
    expect(moverUnPaso(base(), 2, 1)!.slice(0, 2)).toEqual([
      { seccionId: null, preguntas: [1] },
      { seccionId: 10, preguntas: [2, 3, 4] },
    ])
    // La primera de una sección sube al final del grupo anterior.
    expect(moverUnPaso(base(), 5, -1)!.slice(1)).toEqual([
      { seccionId: 10, preguntas: [3, 4, 5] },
      { seccionId: 20, preguntas: [] },
    ])
    expect(moverUnPaso(base(), 1, -1)).toBeNull()
    expect(moverUnPaso(base(), 5, 1)).toBeNull()
  })

  it('las secciones se mueven entre sí, y el grupo de sin sección queda primero', () => {
    expect(moverSeccion(base(), 20, -1)!.map((g) => g.seccionId)).toEqual([null, 20, 10])
    expect(moverSeccion(base(), 10, -1)).toBeNull()
    expect(moverSeccion(base(), 20, 1)).toBeNull()
  })

  it('el pedido lleva las secciones en orden y todas las preguntas con su sección', () => {
    expect(pedidoDeOrden(1, moverPregunta(base(), 1, 20, 0))).toEqual({
      cicloId: 1,
      secciones: [10, 20],
      preguntas: [
        { id: 2, seccionId: null },
        { id: 3, seccionId: 10 },
        { id: 4, seccionId: 10 },
        { id: 1, seccionId: 20 },
        { id: 5, seccionId: 20 },
      ],
    })
  })

  it('aplicar el pedido en memoria da el mismo orden que mostrará el servidor', () => {
    const preguntas = [pregunta(1, 1), pregunta(2, 2), pregunta(3, 3, 10)]
    const secciones = [seccion(10, 1)]
    const pedido = pedidoDeOrden(1, moverPregunta(disposicionDe(armarCuestionario(preguntas, secciones)), 1, 10, 1))
    const aplicado = aplicarOrden(preguntas, secciones, pedido)
    expect(numeros(armarCuestionario(aplicado.preguntas, aplicado.secciones))).toEqual([
      [null, ['1:2']],
      [10, ['2:3', '3:1']],
    ])
  })
})

describe('llenado (V62, P7)', () => {
  it('se llena en los ciclos con aprobadas, en su orden, y al final las sin ciclo', () => {
    const preguntas = [
      { ...pregunta(1, 1, null, 'APROBADA'), cicloId: 2 },
      { ...pregunta(2, 1, null, 'PENDIENTE'), cicloId: 3 },
      { ...pregunta(3, 1, null, 'APROBADA'), cicloId: null },
    ]
    expect(destinosDelLlenado(preguntas, [{ id: 3, nombre: 'Compras' }, { id: 2, nombre: 'Ventas' }])).toEqual([
      { cicloId: 2, nombre: 'Ventas' },
      { cicloId: null, nombre: 'Sin ciclo' },
    ])
  })

  it('el avance cuenta solo las preguntas de los grupos que tienen respuesta', () => {
    const grupos = armarCuestionario([pregunta(1, 1, null, 'APROBADA'), pregunta(2, 2, null, 'APROBADA')], [])
    const avance = avanceDelLlenado(grupos, [
      { preguntaId: 1, respuesta: 'SI', respondidoPor: 1, respondidoPorNombre: 'Ana', respondidoEn: null },
      { preguntaId: 9, respuesta: 'NO', respondidoPor: 1, respondidoPorNombre: 'Ana', respondidoEn: null },
    ])
    expect(avance).toEqual({ respondidas: 1, total: 2 })
    expect(textoAvance(avance)).toBe('1 de 2 respondidas')
    expect(textoAvance({ respondidas: 2, total: 2 })).toBe('Las 2 respondidas')
  })
})
