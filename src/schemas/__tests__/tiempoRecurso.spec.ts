import { describe, expect, it } from 'vitest'
import { tiempoRecursoSchema } from '@/schemas/tiempoRecurso'

/**
 * Validación de la sub-fase 2.2.
 *
 * Casi todo es opcional (el backend no exige nada salvo el nombre de una
 * sucursal listada), así que lo que aporta este esquema son las **dos parejas
 * de fechas**: el backend no las cruza entre sí, de modo que esta es la única
 * defensa contra un rango imposible.
 */
const VACIO = {
  presupuesto: null,
  moneda: null,
  fechaInicio: null,
  fechaFin: null,
  fechaTrabajoCampoInicio: null,
  fechaTrabajoCampoFin: null,
  fechaReunionCierreGerencia: null,
  sucursales: [],
  entregables: [],
}

const errorDe = (data: unknown, campo: string) => {
  const r = tiempoRecursoSchema.safeParse(data)
  return r.success ? undefined : r.error.issues.find((i) => i.path[0] === campo)?.message
}

describe('schemas/tiempoRecurso', () => {
  /** Una fase se puede preparar a medio llenar; el revisor la observa si falta algo. */
  it('acepta el formulario completamente vacío', () => {
    expect(tiempoRecursoSchema.safeParse(VACIO).success).toBe(true)
  })

  it('rechaza un rango de auditoría invertido', () => {
    const r = errorDe(
      { ...VACIO, fechaInicio: new Date(2026, 5, 1), fechaFin: new Date(2026, 0, 1) },
      'fechaFin',
    )
    expect(r).toMatch(/anterior a la de inicio/)
  })

  it('rechaza un trabajo de campo invertido', () => {
    const r = errorDe(
      {
        ...VACIO,
        fechaTrabajoCampoInicio: new Date(2026, 5, 1),
        fechaTrabajoCampoFin: new Date(2026, 0, 1),
      },
      'fechaTrabajoCampoFin',
    )
    expect(r).toMatch(/anterior a su inicio/)
  })

  /**
   * Con una sola fecha de la pareja no hay nada que comparar: exigir la otra
   * obligaría a llenar campos que el backend acepta vacíos.
   */
  it('no exige la pareja completa para validar', () => {
    expect(tiempoRecursoSchema.safeParse({ ...VACIO, fechaInicio: new Date() }).success).toBe(true)
    expect(tiempoRecursoSchema.safeParse({ ...VACIO, fechaFin: new Date() }).success).toBe(true)
  })

  it('acepta el mismo día como inicio y fin', () => {
    const dia = new Date(2026, 3, 10)
    expect(
      tiempoRecursoSchema.safeParse({ ...VACIO, fechaInicio: dia, fechaFin: dia }).success,
    ).toBe(true)
  })

  it('exige el nombre de una sucursal listada', () => {
    const r = tiempoRecursoSchema.safeParse({
      ...VACIO,
      sucursales: [{ nombreSucursal: '   ', orden: 1 }],
    })
    expect(r.success).toBe(false)
  })

  it('rechaza un presupuesto negativo', () => {
    expect(errorDe({ ...VACIO, presupuesto: -5 }, 'presupuesto')).toMatch(/negativo/)
  })

  /** Solo los tres valores del enum del backend. */
  it('rechaza un entregable que no existe', () => {
    expect(tiempoRecursoSchema.safeParse({ ...VACIO, entregables: ['OTRA_COSA'] }).success).toBe(
      false,
    )
  })
})
