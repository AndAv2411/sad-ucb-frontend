import { describe, expect, it } from 'vitest'
import type { FaseIndice, FaseResumen } from '@/api/fases'
import type { Miembro } from '@/api/proyectos'
import type { Riesgo } from '@/api/riesgos'
import type { Procedimiento } from '@/api/programa'
import type { DashboardGerencial } from '@/api/dashboard'
import {
  aportePorMiembro,
  atributosDeHallazgos,
  avancePorFasePadre,
  coberturaDeLaMuestra,
  coberturaDeRiesgos,
  desempenoPorTramo,
  etiquetaDePeriodo,
  firmasPendientes,
  observacionesPorSubFase,
  porProcedencia,
  procedimientosPorAsercion,
  proporcionAprobada,
  riesgosPorCiclo,
  riesgosPorManejo,
  totalDeFila,
} from '@/lib/indicadores'

/** Los indicadores de los paneles y de las sub-fases (B3, 2026-10-05): de los datos a las filas de cada gráfico. */

const fase = (id: number, codigo: string, estado: FaseResumen['estado']): FaseResumen => ({
  id,
  codigo,
  nombre: `Sub-fase ${codigo}`,
  fasePadre: Number(codigo[0]),
  orden: id,
  estado,
})
const miembro = (usuarioId: number, nombre: string, rol: Miembro['rol']): Miembro => ({
  usuarioId,
  nombre,
  email: `${usuarioId}@ucb.edu.bo`,
  rol,
})
const riesgo = (id: number, extra: Partial<Riesgo>): Riesgo =>
  ({
    id,
    faseId: 1,
    descripcion: `Riesgo ${id}`,
    cicloId: null,
    cicloNombre: null,
    manejoRiesgo: null,
    riesgoInherente: null,
    riesgoIncorreccionMaterial: null,
    sugeridoPorIa: false,
    ...extra,
  }) as Riesgo

describe('avance y firmas del proyecto', () => {
  const indice: FaseIndice[] = [
    { fasePadre: 1, nombreFasePadre: 'Conocimiento', progresoPorcentaje: 100, fases: [fase(1, '1.1', 'APROBADO'), fase(2, '1.2', 'PREPARADO')] },
    { fasePadre: 2, nombreFasePadre: 'Alcance', progresoPorcentaje: 50, fases: [fase(3, '2.1', 'REVISADO'), fase(4, '2.2', null)] },
  ]

  it('el avance de cada fase padre cuenta sus sub-fases por estado', () => {
    const [f1, f2] = avancePorFasePadre(indice)
    expect(f1!.etiqueta).toBe('1. Conocimiento')
    expect(f1!.valores).toMatchObject({ APROBADO: 1, PREPARADO: 1, POR_INICIAR: 0 })
    expect(f2!.valores).toMatchObject({ REVISADO: 1, POR_INICIAR: 1 })
    expect(totalDeFila(f2!)).toBe(2)
  })

  /** Con tres firmas: los revisores (y el socio) pueden revisar lo preparado; solo el socio aprueba lo revisado. */
  it('las firmas pendientes, por paso y por quién puede destrabarlas', () => {
    const fases = indice.flatMap((g) => g.fases)
    const f = firmasPendientes(fases, [
      miembro(1, 'Ana', 'JUNIOR'),
      miembro(2, 'Berta', 'SUPERVISOR'),
      miembro(3, 'Carla', 'SOCIO'),
    ])
    expect(f.porElaborar.map((x) => x.codigo)).toEqual(['2.2'])
    expect(f.porRevisar.map((x) => x.codigo)).toEqual(['1.2'])
    expect(f.porAprobar.map((x) => x.codigo)).toEqual(['2.1'])
    // El junior no firma revisiones; el socio puede revisar y aprobar, así que va primero.
    expect(f.personas).toEqual([
      { usuarioId: 3, nombre: 'Carla', rol: 'SOCIO', revisar: 1, aprobar: 1 },
      { usuarioId: 2, nombre: 'Berta', rol: 'SUPERVISOR', revisar: 1, aprobar: 0 },
    ])
  })
})

describe('riesgos de 4.3', () => {
  const riesgos = [
    riesgo(1, { cicloNombre: 'Ventas', riesgoInherente: 'ALTO', riesgoIncorreccionMaterial: 'MODERADO', manejoRiesgo: 'MITIGAR' }),
    riesgo(2, { cicloNombre: 'Ventas', riesgoInherente: 'BAJO', manejoRiesgo: 'MITIGAR', sugeridoPorIa: true }),
    riesgo(3, { cicloNombre: 'Compras', riesgoInherente: 'MODERADO', manejoRiesgo: 'ACEPTAR' }),
    riesgo(4, { riesgoInherente: 'ALTO' }),
  ]

  it('por ciclo y nivel, con lo sin ciclo al final; sin el de control, «Sin calcular»', () => {
    const inherente = riesgosPorCiclo(riesgos, 'inherente')
    expect(inherente.map((f) => f.etiqueta)).toEqual(['Compras', 'Ventas', 'Sin ciclo'])
    expect(inherente[1]!.valores).toEqual({ ALTO: 1, BAJO: 1 })
    const incorreccion = riesgosPorCiclo(riesgos, 'incorreccion')
    expect(incorreccion[1]!.valores).toEqual({ MODERADO: 1, SIN_NIVEL: 1 })
  })

  it('por manejo en el orden del catálogo, sin los vacíos, y lo que no tiene manejo al final', () => {
    expect(riesgosPorManejo(riesgos).map((f) => [f.etiqueta, f.valores.cantidad])).toEqual([
      ['Mitigar', 2],
      ['Aceptar', 1],
      ['Sin definir', 1],
    ])
  })

  it('del equipo y de la IA', () => {
    expect(porProcedencia(riesgos, 'Riesgos')[0]!.valores).toEqual({ PROPIO: 3, IA: 1 })
  })

  it('el programa cubre los riesgos que tienen al menos un procedimiento', () => {
    const procedimientos = [
      { riesgoId: 1, aserciones: ['EXISTENCIA', 'VALORACION'] },
      { riesgoId: 1, aserciones: ['EXISTENCIA'] },
      { riesgoId: null, aserciones: ['INTEGRIDAD'] },
    ] as unknown as Procedimiento[]
    const c = coberturaDeRiesgos(riesgos, procedimientos)
    expect(c.cubiertos).toBe(1)
    expect(c.total).toBe(4)
    expect(c.sinCubrir.map((r) => r.id)).toEqual([2, 3, 4])
    expect(c.filas.find((f) => f.etiqueta === 'Ventas')!.valores).toEqual({ CUBIERTO: 1, SIN_CUBRIR: 1 })
    const porAsercion = procedimientosPorAsercion(procedimientos)
    expect(porAsercion.find((f) => f.clave === 'EXISTENCIA')!.valores.cantidad).toBe(2)
    expect(porAsercion.every((f) => f.valores.cantidad! > 0)).toBe(true)
  })
})

describe('cobertura de la muestra (4.2)', () => {
  it('separa partidas específicas, sorteados y lo que queda fuera', () => {
    const c = coberturaDeLaMuestra(
      { especificas: { monto: 3000, registros: 1 }, sorteados: { monto: 1000, registros: 4 } },
      10000,
      50,
    )
    expect(c.monto!.valores).toEqual({ ESPECIFICAS: 3000, SORTEADOS: 1000, RESTO: 6000 })
    expect(c.proporcionMonto).toBeCloseTo(0.4)
    expect(c.proporcionRegistros).toBeCloseTo(0.1)
  })

  it('sin el total de la población no hay fila', () => {
    const c = coberturaDeLaMuestra({ especificas: { monto: 0, registros: 0 }, sorteados: { monto: 5, registros: 1 } }, null, 0)
    expect(c.monto).toBeNull()
    expect(c.registros).toBeNull()
    expect(c.proporcionMonto).toBeNull()
  })
})

describe('panel gerencial', () => {
  it('las observaciones, de la sub-fase más observada a la menos, sin las que no tienen', () => {
    const datos = {
      subFases: [
        { codigo: '1.1', nombre: 'Entorno', porEstado: {}, observaciones: 2, proyectosObservados: 1 },
        { codigo: '1.2', nombre: 'Naturaleza', porEstado: {}, observaciones: 0, proyectosObservados: 0 },
        { codigo: '5.2', nombre: 'MPA', porEstado: {}, observaciones: 5, proyectosObservados: 3 },
      ],
    } as unknown as DashboardGerencial
    const filas = observacionesPorSubFase(datos)
    expect(filas.map((f) => f.clave)).toEqual(['5.2', '1.1'])
    expect(filas[0]!.detalle).toBe('en 3 proyectos')
    expect(filas[1]!.detalle).toBe('en 1 proyecto')
  })

  it('el período con la etiqueta de siempre', () => {
    expect(etiquetaDePeriodo('2026-2')).toBe('2026 · II semestre')
    expect(etiquetaDePeriodo(null)).toBe('Sin período')
  })
})

/** El desempeño por la nota (2026-10-05): aprobación en 60, solo conteos. */
describe('desempeño de los estudiantes', () => {
  const con = (porTramo: Record<string, number>, evaluaciones: number) =>
    ({ desempeno: { evaluaciones, promedio: 70, porTramo } }) as unknown as DashboardGerencial

  it('una fila por tramo, en orden, con ceros incluidos', () => {
    const filas = desempenoPorTramo(con({ REPROBADO: 2, REGULAR: 0, BUENO: 5, EXCELENTE: 3 }, 10))
    expect(filas.map((f) => [f.clave, totalDeFila(f)])).toEqual([
      ['REPROBADO', 2],
      ['REGULAR', 0],
      ['BUENO', 5],
      ['EXCELENTE', 3],
    ])
  })

  it('aprueba lo que no está en el tramo reprobado; sin evaluaciones, nada', () => {
    expect(proporcionAprobada(con({ REPROBADO: 2, REGULAR: 0, BUENO: 5, EXCELENTE: 3 }, 10))).toBeCloseTo(0.8)
    expect(proporcionAprobada(con({ REPROBADO: 0, REGULAR: 0, BUENO: 0, EXCELENTE: 0 }, 0))).toBeNull()
  })
})

/** El aporte de cada miembro (2026-10-05): cada rol aporta con su tipo de firma; sin ranking, en el orden de los roles. */
describe('aporte de cada miembro', () => {
  it('cuenta las firmas vigentes y los hallazgos de cada uno, en el orden de los roles', () => {
    const fases = [
      { preparadoPor: 1, revisadoPor: 2, aprobadoPor: 3 },
      { preparadoPor: 1, revisadoPor: 3, aprobadoPor: null },
      { preparadoPor: 2, revisadoPor: null, aprobadoPor: null },
    ]
    const filas = aportePorMiembro(
      fases,
      [miembro(1, 'Ana', 'JUNIOR'), miembro(2, 'Berta', 'SUPERVISOR'), miembro(3, 'Carla', 'SOCIO'), miembro(4, 'Dora', 'SENIOR')],
      [{ creadoPor: 1 }, { creadoPor: 1 }, { creadoPor: 4 }],
    )
    expect(filas.map((f) => f.etiqueta)).toEqual(['Carla', 'Berta', 'Dora', 'Ana'])
    expect(filas[0]!.valores).toEqual({ ELABORADAS: 0, REVISADAS: 1, APROBADAS: 1, HALLAZGOS: 0 })
    expect(filas[1]!.valores).toEqual({ ELABORADAS: 1, REVISADAS: 1, APROBADAS: 0, HALLAZGOS: 0 })
    expect(filas[3]!.valores).toEqual({ ELABORADAS: 2, REVISADAS: 0, APROBADAS: 0, HALLAZGOS: 2 })
    expect(filas[1]!.detalle).toBe('Supervisor')
  })

  it('en cuántos hallazgos está escrito cada atributo (solo espacios no cuenta)', () => {
    const filas = atributosDeHallazgos([
      { condicion: 'a', criterio: 'b', causa: '  ', efecto: null, recomendacion: 'r' },
      { condicion: 'a', criterio: null, causa: 'c', efecto: null, recomendacion: '' },
    ])
    expect(filas.map((f) => [f.clave, f.valores.ESCRITO, f.valores.FALTA])).toEqual([
      ['condicion', 2, 0],
      ['criterio', 1, 1],
      ['causa', 1, 1],
      ['efecto', 0, 2],
      ['recomendacion', 1, 1],
    ])
  })
})
