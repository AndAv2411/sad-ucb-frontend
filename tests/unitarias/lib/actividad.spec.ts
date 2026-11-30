import { describe, expect, it } from 'vitest'
import type { EntradaActividad } from '@/api/actividad'
import { describirActividad, GRUPOS_ACTIVIDAD, porDia } from '@/lib/actividad'

/** La bitácora del proyecto en frases (backend V59). */
const entrada = (tipo: string, detalle: Record<string, unknown> = {}, extra: Partial<EntradaActividad> = {}) =>
  ({
    id: 1,
    tipo,
    grupo: 'FIRMAS',
    faseId: 31,
    faseCodigo: '3.1',
    faseNombre: 'Cuestionarios de control interno',
    usuarioId: 7,
    usuarioNombre: 'Ana Quispe',
    detalle,
    reconstruida: false,
    creadoEn: '2026-10-09T15:00:00Z',
    ...extra,
  }) as EntradaActividad

/** Los tipos de `TipoActividad` del backend: si se agrega uno, se agrega aquí y en `lib/actividad`. */
const TIPOS = [
  'FASE_INICIADA', 'FASE_PREPARADA', 'FASE_REVISADA', 'REVISION_DESHECHA', 'FASE_APROBADA', 'FASE_OBSERVADA',
  'FASE_RETIRADA', 'RECORDATORIO_ENVIADO', 'PREGUNTA_ESCRITA', 'PREGUNTAS_DESDE_BANCO', 'PREGUNTA_EDITADA',
  'PREGUNTA_BORRADA', 'PREGUNTA_APROBADA', 'PREGUNTA_RECHAZADA', 'SECCION_CREADA', 'SECCION_RENOMBRADA',
  'SECCION_BORRADA', 'ARCHIVO_SUBIDO', 'ARCHIVO_NUEVA_VERSION',
  'ARCHIVO_BORRADO', 'FLUJOGRAMA_APROBADO', 'FLUJOGRAMA_RECHAZADO', 'CICLO_CREADO', 'CICLO_RENOMBRADO', 'CICLO_BORRADO', 'PROYECTO_CREADO', 'PROYECTO_EDITADO',
  'MIEMBRO_AGREGADO', 'MIEMBRO_ROL_CAMBIADO', 'MIEMBRO_QUITADO', 'INDEPENDENCIA_DECLARADA', 'INVITACION_ENVIADA', 'INVITACION_ACEPTADA',
  'INVITACION_RECHAZADA', 'INVITACION_CANCELADA', 'SUGERENCIA_IA_ACEPTADA', 'POBLACION_IMPORTADA', 'MUESTRA_SORTEADA',
  'MUESTREO_BORRADO', 'HALLAZGO_CREADO', 'HALLAZGO_BORRADO', 'HALLAZGO_ACEPTADO', 'HALLAZGO_RECHAZADO',
  'HALLAZGO_ARCHIVO_AGREGADO', 'HALLAZGO_ARCHIVO_QUITADO',
]

describe('lib/actividad', () => {
  it.each(TIPOS)('%s tiene su frase y su ícono, aun sin detalle', (tipo) => {
    const d = describirActividad(entrada(tipo))
    expect(d.icono).not.toBe('pi pi-circle')
    expect(d.frase).not.toContain('_')
    expect(d.frase).not.toMatch(/undefined|null/)
  })

  it('las secciones del cuestionario (V61): con su ciclo, y al borrarla, qué pasó con sus preguntas', () => {
    expect(describirActividad(entrada('SECCION_CREADA', { nombre: 'Facturación', ciclo: 'Ventas' })).frase).toBe(
      'creó la sección «Facturación» de Ventas',
    )
    expect(describirActividad(entrada('SECCION_BORRADA', { nombre: 'Facturación', preguntas: 3 })).frase).toBe(
      'borró la sección «Facturación» sin ciclo; sus 3 preguntas quedaron sin sección',
    )
  })

  it('las preguntas: el ciclo o «sin ciclo», el texto citado y el motivo aparte', () => {
    const rechazada = describirActividad(
      entrada('PREGUNTA_RECHAZADA', { texto: '¿Se concilian\nlas ventas?', ciclo: 'Ventas', motivo: 'Muy general' }),
    )
    expect(rechazada.frase).toBe('rechazó una pregunta de Ventas')
    expect(rechazada.cita).toBe('¿Se concilian\nlas ventas?')
    expect(rechazada.nota).toBe('Motivo: Muy general')
    expect(rechazada.tono).toBe('aviso')
    expect(describirActividad(entrada('PREGUNTA_APROBADA', { texto: '¿Algo?' })).frase).toBe(
      'aprobó una pregunta sin ciclo',
    )
    expect(describirActividad(entrada('PREGUNTA_ESCRITA', { texto: '¿Algo?', delBanco: true })).frase).toBe(
      'agregó del banco una pregunta sin ciclo',
    )
    expect(describirActividad(entrada('PREGUNTA_EDITADA', { ciclo: 'Ventas', volvioAPendiente: true })).frase).toBe(
      'editó una pregunta de Ventas, que volvió a quedar pendiente',
    )
    expect(
      describirActividad(entrada('PREGUNTAS_DESDE_BANCO', { cantidad: 5, omitidas: 2, ciclo: 'Ventas' })).frase,
    ).toBe('agregó 5 preguntas del banco a Ventas (2 ya estaban)')
    expect(describirActividad(entrada('PREGUNTAS_DESDE_BANCO', { cantidad: 1, omitidas: 0 })).frase).toBe(
      'agregó 1 pregunta del banco sin ciclo',
    )
  })

  it('las firmas no repiten la sub-fase (va al lado como enlace); la observación cita el comentario', () => {
    expect(describirActividad(entrada('FASE_PREPARADA')).frase).toBe('marcó la sub-fase como Preparado')
    const observada = describirActividad(entrada('FASE_OBSERVADA', { comentario: 'Falta la nómina.' }))
    expect(observada.cita).toBe('Falta la nómina.')
    expect(observada.frase).not.toContain('3.1')
    expect(describirActividad(entrada('FASE_APROBADA')).tono).toBe('exito')
  })

  it('el equipo con su rol en castellano, y quien se quita a sí mismo «sale»', () => {
    expect(describirActividad(entrada('MIEMBRO_ROL_CAMBIADO', { nombre: 'Diego', de: 'JUNIOR', a: 'SENIOR' })).frase).toBe(
      'cambió el rol de Diego de Junior a Senior',
    )
    expect(describirActividad(entrada('INVITACION_ACEPTADA', { rol: 'SUPERVISOR' })).frase).toBe(
      'se unió al equipo como Supervisor',
    )
    expect(describirActividad(entrada('MIEMBRO_QUITADO', { nombre: 'Ana Quispe' })).frase).toBe('salió del proyecto')
    expect(describirActividad(entrada('MIEMBRO_QUITADO', { nombre: 'Diego' })).frase).toBe('quitó a Diego del equipo')
    // V71: sin el texto de la situación.
    expect(describirActividad(entrada('INDEPENDENCIA_DECLARADA', { conSituacion: false })).frase).toBe(
      'declaró su independencia',
    )
    expect(describirActividad(entrada('INDEPENDENCIA_DECLARADA', { conSituacion: true })).frase).toBe(
      'declaró su independencia e informó una situación',
    )
  })

  it('lo demás: IA con su justificación, muestreo con su semilla, archivos y ciclos con su nombre', () => {
    const ia = describirActividad(
      entrada('SUGERENCIA_IA_ACEPTADA', { que: 'RIESGO', titulo: 'Ventas ficticias', justificacion: 'Lo confirma', sinRespaldo: true }),
    )
    expect(ia.frase).toBe('aceptó un riesgo de la IA, sin respaldo normativo')
    expect(ia.cita).toBe('Ventas ficticias')
    expect(ia.nota).toBe('Justificación: Lo confirma')
    // Las preguntas de la 3.1 (V74) traen su texto en `texto`.
    const pregunta = describirActividad(
      entrada('SUGERENCIA_IA_ACEPTADA', { que: 'PREGUNTA_CONTROL', texto: '¿Se aprueban las compras?', ciclo: 'Compras' }),
    )
    expect(pregunta.frase).toBe('aceptó de la IA una pregunta del cuestionario de control interno de Compras')
    expect(
      describirActividad(entrada('SUGERENCIA_IA_ACEPTADA', { que: 'PREGUNTA_CONTROL', texto: '¿Hay código de ética?' })).frase,
    ).toBe('aceptó de la IA una pregunta del cuestionario de control interno sin ciclo')
    expect(pregunta.cita).toBe('¿Se aprueban las compras?')
    expect(describirActividad(entrada('MUESTRA_SORTEADA', { muestreo: 'Cuentas por cobrar', tamano: 25, semilla: 1234 })).frase).toBe(
      'sorteó la muestra de «Cuentas por cobrar»: 25 registros, semilla 1234',
    )
    expect(describirActividad(entrada('ARCHIVO_NUEVA_VERSION', { nombre: 'flujo.png', version: 3 })).frase).toBe(
      'subió la versión 3 de «flujo.png»',
    )
    expect(describirActividad(entrada('HALLAZGO_ARCHIVO_AGREGADO', { nombre: 'acta.pdf', fase: '1.1' })).frase).toBe(
      'vinculó «acta.pdf» de la 1.1 a un hallazgo',
    )
    const rechazo = describirActividad(entrada('FLUJOGRAMA_RECHAZADO', { ciclo: 'Compras', motivo: 'Incompleto' }))
    expect(rechazo.frase).toBe('rechazó el flujograma de Compras')
    expect(rechazo.nota).toBe('Motivo: Incompleto')
    expect(describirActividad(entrada('CICLO_BORRADO', { nombre: 'Compras', preguntas: 4 })).frase).toBe(
      'borró el ciclo «Compras» con sus 4 preguntas',
    )
  })

  it('un tipo desconocido se muestra legible, no se esconde', () => {
    expect(describirActividad(entrada('ALGO_NUEVO')).frase).toBe('algo nuevo')
  })

  it('agrupa por día en el orden en que llegan', () => {
    const dias = porDia(
      [
        { creadoEn: '2026-10-09T15:00:00Z' },
        { creadoEn: '2026-10-09T13:00:00Z' },
        { creadoEn: '2026-10-08T15:00:00Z' },
      ],
      (c) => c.slice(0, 10),
    )
    expect(dias.map((g) => [g.dia, g.entradas.length])).toEqual([
      ['2026-10-09', 2],
      ['2026-10-08', 1],
    ])
  })

  it('un grupo por cada grupo del backend', () => {
    expect(GRUPOS_ACTIVIDAD.map((g) => g.valor)).toEqual([
      'FIRMAS', 'PREGUNTAS', 'ARCHIVOS', 'CICLOS', 'EQUIPO', 'IA', 'MUESTREO', 'HALLAZGOS',
    ])
  })
})
