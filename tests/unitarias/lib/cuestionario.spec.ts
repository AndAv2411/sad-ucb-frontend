import { describe, expect, it } from 'vitest'
import { AxiosError } from 'axios'
import {
  bloqueosDeFirma,
  clavePreguntasIa,
  mensajeAlAgregarSugerencia,
  prefijoPreguntasIa,
  preguntasPorCiclo,
  resumirPreguntas,
  SIN_BLOQUEOS,
  textoResumen,
} from '@/lib/cuestionario'
import type { EstadoPregunta, PreguntaCuestionario } from '@/api/preguntasCuestionario'

/** Las preguntas del cuestionario de la 3.1 (B4, backend V48). */
let siguiente = 1
const pregunta = (estado: EstadoPregunta, cicloId = 1): PreguntaCuestionario => ({
  id: siguiente++,
  faseId: 5,
  cicloId,
  cicloNombre: cicloId === 1 ? 'Ventas' : 'Compras',
  seccionId: null,
  orden: 1,
  texto: '¿Pregunta?',
  bancoPreguntaId: null,
  sugeridoPorIa: false,
  sinRespaldoNormativo: false,
  justificacionAceptacion: null,
  fuente: null,
  estado,
  motivoRechazo: estado === 'RECHAZADA' ? 'Ambigua' : null,
  revisadoPor: null,
  revisadoPorNombre: null,
  revisadoEn: null,
  creadoPor: 1,
  creadoPorNombre: 'Ana',
  creadoEn: '2026-10-05T10:00:00Z',
  version: '2026-10-05T10:00:00Z',
})

describe('resumen de las preguntas', () => {
  it('cuenta cada estado y lo dice sin los que están en cero', () => {
    const r = resumirPreguntas([pregunta('APROBADA'), pregunta('APROBADA'), pregunta('PENDIENTE')])
    expect(r).toEqual({ total: 3, aprobadas: 2, rechazadas: 0, pendientes: 1 })
    expect(textoResumen(r)).toBe('2 aprobadas · 1 pendiente')
  })

  it('en singular y en plural', () => {
    expect(textoResumen(resumirPreguntas([pregunta('RECHAZADA'), pregunta('PENDIENTE'), pregunta('PENDIENTE')]))).toBe(
      '1 rechazada · 2 pendientes',
    )
  })

  it('sin preguntas, vacío', () => {
    expect(textoResumen(resumirPreguntas([]))).toBe('')
  })
})

describe('bloqueos de las firmas', () => {
  it('sin preguntas, o todas aprobadas, no bloquea nada', () => {
    expect(bloqueosDeFirma([])).toEqual(SIN_BLOQUEOS)
    expect(bloqueosDeFirma([pregunta('APROBADA')])).toEqual(SIN_BLOQUEOS)
  })

  it('las pendientes dejan preparar, pero no revisar ni aprobar', () => {
    const b = bloqueosDeFirma([pregunta('PENDIENTE'), pregunta('APROBADA')])
    expect(b.preparar).toBeNull()
    expect(b.revisar).toBe(
      'Queda 1 pregunta del cuestionario sin aprobar.',
    )
    expect(b.aprobar).toBe('Queda 1 pregunta del cuestionario sin aprobar.')
  })

  it('las rechazadas bloquean las tres', () => {
    const b = bloqueosDeFirma([pregunta('RECHAZADA'), pregunta('RECHAZADA'), pregunta('PENDIENTE')])
    expect(b.preparar).toBe(
      'Hay 2 preguntas rechazadas en el cuestionario: corrígelas antes de marcar la sub-fase como preparada.',
    )
    expect(b.revisar).toContain('3 preguntas del cuestionario sin aprobar')
    expect(b.aprobar).not.toBeNull()
  })

  it('una sola rechazada, en singular', () => {
    expect(bloqueosDeFirma([pregunta('RECHAZADA')]).preparar).toContain('1 pregunta rechazada en el cuestionario: corrígela')
  })

  it('con el llenado (V62), las aprobadas sin responder dejan preparar, pero no revisar ni aprobar', () => {
    const [a, b, c] = [pregunta('APROBADA'), pregunta('APROBADA'), pregunta('APROBADA')]
    const b1 = bloqueosDeFirma([a!, b!, c!], new Set([a!.id]))
    expect(b1.preparar).toBeNull()
    expect(b1.revisar).toBe('Quedan 2 preguntas aprobadas sin responder en el llenado del cuestionario.')
    expect(b1.aprobar).toBe(b1.revisar)
    expect(bloqueosDeFirma([a!, b!, c!], new Set([a!.id, b!.id, c!.id]))).toEqual(SIN_BLOQUEOS)
  })

  it('pendientes y sin responder, las dos razones', () => {
    const a = pregunta('APROBADA')
    expect(bloqueosDeFirma([a, pregunta('PENDIENTE')], new Set()).revisar).toBe(
      'Queda 1 pregunta del cuestionario sin aprobar. Queda 1 pregunta aprobada sin responder en el llenado del cuestionario.',
    )
  })
})

describe('preguntas por ciclo', () => {
  it('agrupa por ciclo, en el orden en que llegan', () => {
    const a = pregunta('APROBADA', 1)
    const b = pregunta('PENDIENTE', 2)
    const c = pregunta('PENDIENTE', 1)
    const porCiclo = preguntasPorCiclo([a, b, c])
    expect(porCiclo.get(1)).toEqual([a, c])
    expect(porCiclo.get(2)).toEqual([b])
    expect(porCiclo.get(3)).toBeUndefined()
  })
})

describe('consulta de preguntas a la IA (V74)', () => {
  it('va aparte por ciclo, y las sin ciclo tienen la suya', () => {
    expect(clavePreguntasIa(31, 7)).toBe('preguntas:31:7')
    expect(clavePreguntasIa(31, null)).toBe('preguntas:31:sin-ciclo')
    expect(clavePreguntasIa(31, 7)).not.toBe(clavePreguntasIa(31, 8))
    expect(clavePreguntasIa(31, 7).startsWith(prefijoPreguntasIa(31))).toBe(true)
    expect(clavePreguntasIa(310, 7).startsWith(prefijoPreguntasIa(31))).toBe(false)
  })

  it('el error al agregar una sugerencia, en palabras del diálogo', () => {
    const error = (detail: string) =>
      new AxiosError('400', 'ERR_BAD_REQUEST', undefined, undefined, {
        status: 400,
        data: { title: 'Datos inválidos', detail },
      } as never)
    expect(mensajeAlAgregarSugerencia(error('seccionId: no es una sección de este ciclo'))).toContain(
      'La sección elegida ya no existe',
    )
    expect(mensajeAlAgregarSugerencia(error('cicloId: no es un ciclo de este proyecto'))).toContain(
      'Este ciclo ya no existe',
    )
  })
})
