import { describe, expect, it } from 'vitest'
import { progresoProyecto } from '@/lib/proyectos'

/** Progreso total en el listado de proyectos (2026-09-16). */
const p = (fasesAprobadas: number, fasesIniciadas: number, fasesTotal = 11) =>
  progresoProyecto({ fasesTotal, fasesAprobadas, fasesIniciadas })

describe('progresoProyecto', () => {
  it('un proyecto recién creado está en 0 %', () => {
    expect(p(0, 0)).toMatchObject({ porcentaje: 0, porcentajeEnCurso: 0, aprobadas: 0, enCurso: 0 })
  })

  /** El motivo de contar aprobadas: todo preparado y nada aprobado no es un proyecto terminado. */
  it('lo preparado sin aprobar no suma al porcentaje, pero se ve en curso', () => {
    const r = p(0, 11)
    expect(r.porcentaje).toBe(0)
    expect(r.enCurso).toBe(11)
    expect(r.porcentajeEnCurso).toBe(100)
  })

  it('redondea hacia abajo: 10 de 11 no se muestra como 100 %', () => {
    expect(p(10, 10).porcentaje).toBe(90)
    expect(p(11, 11).porcentaje).toBe(100)
  })

  it('las iniciadas incluyen a las aprobadas: en curso es la diferencia', () => {
    const r = p(7, 10)
    expect(r.aprobadas).toBe(7)
    expect(r.enCurso).toBe(3)
    expect(r.porcentaje).toBe(63)
    // Los dos tramos juntos no pasan de lo iniciado (10/11 = 90 %).
    expect(r.porcentaje + r.porcentajeEnCurso).toBe(90)
  })

  it('no se rompe con datos incoherentes o sin sub-fases', () => {
    expect(p(0, 0, 0)).toMatchObject({ porcentaje: 0, porcentajeEnCurso: 0, total: 0 })
    expect(p(5, 3).enCurso).toBe(0)
    expect(p(20, 20).porcentaje).toBe(100)
  })
})
