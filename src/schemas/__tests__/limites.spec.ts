import { describe, expect, it } from 'vitest'
import { competidorSchema } from '@/schemas/entornoExterno'
import { naturalezaEntidadSchema } from '@/schemas/naturalezaEntidad'
import { miembroEquipoSchema } from '@/schemas/alcanceObjetivo'
import { sucursalSchema, tiempoRecursoSchema } from '@/schemas/tiempoRecurso'
import { proyectoEditarSchema } from '@/schemas/proyecto'
import { materialidadSchema } from '@/schemas/materialidad'
import { configuracionMuestreoSchema } from '@/schemas/muestreo'
import * as L from '@/schemas/limites'

/**
 * Los topes que impone la base de datos.
 *
 * Este archivo existe por un bug real: hasta el 2026-09-08 varios campos
 * dejaban escribir mucho más de lo que la columna aguanta, y como el backend no
 * tiene `@Size` en las fases 1 y 2, pasarse daba un **500 opaco** en vez de un
 * mensaje. El peor era "estructura de propiedad": columna de 60 caracteres,
 * esquema que permitía 5000.
 *
 * Cada caso prueba **el límite y el límite + 1**. Un test que solo probara un
 * valor enorme pasaría aunque el número estuviera mal por poco, que es
 * exactamente como se coló la primera vez.
 */

/** Texto de exactamente `n` caracteres. */
const texto = (n: number) => 'A'.repeat(n)

const naturaleza = (estructuraPropiedad: string) => ({
  actividadPrincipal: 'x',
  estructuraPropiedad,
  principalesClientes: 'x',
})
const materialidad = (extra: Record<string, unknown> = {}) => ({
  empresaPie: false,
  puntoReferencia: '',
  valorBase: null,
  rangoPieMin: null,
  rangoPieMax: null,
  porcentajeSeleccionado: null,
  valorRedondeado: null,
  rangoDesempenoMin: null,
  rangoDesempenoMax: null,
  porcentajeDesempeno: null,
  valorDesempenoRedondeado: null,
  baseMaterialidadEspecifica: null,
  especificas: [],
  ...extra,
})
const muestreo = (extra: Record<string, unknown> = {}) => ({
  nombre: 'Cuentas por cobrar',
  finalidadPrueba: '',
  cuentaExaminada: '',
  objetivoPrueba: '',
  poblacionProbada: '',
  unidadMuestreo: '',
  procedimiento: '',
  definicionError: '',
  justificacion: '',
  tamanoMuestra: null,
  semilla: null,
  registroDesde: null,
  registroHasta: null,
  permitirDuplicados: false,
  ...extra,
})

describe('límites de columna: cada esquema corta donde corta la base', () => {
  const casos: [string, number, (v: string) => { success: boolean }][] = [
    [
      '1.1 competidor.razonSocial',
      L.MAX_RAZON_SOCIAL_COMPETIDOR,
      (v) => competidorSchema.safeParse({ razonSocial: v, orden: 1 }),
    ],
    [
      '2.1 equipo.nombre',
      L.MAX_EQUIPO_NOMBRE,
      (v) => miembroEquipoSchema.safeParse({ nombre: v, cargo: null, responsabilidad: null, orden: 1 }),
    ],
    [
      '2.1 equipo.cargo',
      L.MAX_EQUIPO_CARGO,
      (v) => miembroEquipoSchema.safeParse({ nombre: 'x', cargo: v, responsabilidad: null, orden: 1 }),
    ],
    [
      '2.1 equipo.responsabilidad',
      L.MAX_EQUIPO_RESPONSABILIDAD,
      (v) => miembroEquipoSchema.safeParse({ nombre: 'x', cargo: null, responsabilidad: v, orden: 1 }),
    ],
    [
      '2.2 sucursal.nombreSucursal',
      L.MAX_NOMBRE_SUCURSAL,
      (v) => sucursalSchema.safeParse({ nombreSucursal: v, orden: 1 }),
    ],
    [
      '4.1 puntoReferencia',
      L.MAX_PUNTO_REFERENCIA,
      (v) => materialidadSchema.safeParse(materialidad({ puntoReferencia: v })),
    ],
    [
      '4.2 justificacion',
      L.MAX_TEXTO_LARGO,
      (v) => configuracionMuestreoSchema.safeParse(muestreo({ justificacion: v })),
    ],
  ]

  for (const [nombre, limite, parsear] of casos) {
    it(`${nombre} acepta ${limite} y rechaza ${limite + 1}`, () => {
      expect(parsear(texto(limite)).success, `debería aceptar ${limite}`).toBe(true)
      expect(parsear(texto(limite + 1)).success, `debería rechazar ${limite + 1}`).toBe(false)
    })
  }

  /**
   * El caso que originó este archivo, ahora al revés.
   *
   * `estructura_propiedad` era `VARCHAR(60)` —menos que una frase— y escribir
   * una respuesta honesta daba un 500 opaco. El backend la pasó a `TEXT`
   * (migración V16, 2026-09-09) y el campo volvió a admitir texto largo. Se
   * deja el test dado vuelta para que, si alguien reintrodujera el tope, se vea
   * que es una regresión y no una regla nueva.
   */
  it('“estructura de propiedad” ya admite una frase completa, y un párrafo', () => {
    const frase = 'Sociedad anónima con capital dividido en acciones ordinarias y preferentes'
    expect(frase.length).toBeGreaterThan(60)
    expect(naturalezaEntidadSchema.safeParse(naturaleza(frase)).success).toBe(true)
    expect(naturalezaEntidadSchema.safeParse(naturaleza('A'.repeat(2000))).success).toBe(true)
  })

  /**
   * La precisión de los porcentajes de materialidad **sí** sigue siendo un
   * límite de la base: `NUMERIC(5,4)` sobre una fracción son 2 decimales de
   * porcentaje. Los `InputNumber` usan esta constante para no ofrecer más.
   */
  it('los porcentajes de materialidad admiten 2 decimales, que es lo que la base guarda', () => {
    expect(L.DECIMALES_PORCENTAJE).toBe(2)
  })
})

describe('schemas/materialidad', () => {
  it('acepta el formulario vacío: una fase se puede preparar a medio llenar', () => {
    expect(materialidadSchema.safeParse(materialidad()).success).toBe(true)
  })

  it('rechaza valores negativos', () => {
    expect(materialidadSchema.safeParse(materialidad({ valorBase: -1 })).success).toBe(false)
    expect(materialidadSchema.safeParse(materialidad({ valorRedondeado: -1 })).success).toBe(false)
  })

  /** Los porcentajes se validan en unidades de pantalla: 5 = 5 %, no 0.05. */
  it('acota los porcentajes a 0–100 en unidades de pantalla', () => {
    expect(materialidadSchema.safeParse(materialidad({ porcentajeSeleccionado: 100 })).success).toBe(
      true,
    )
    expect(
      materialidadSchema.safeParse(materialidad({ porcentajeSeleccionado: 101 })).success,
    ).toBe(false)
  })

  it('rechaza el rango del criterio invertido', () => {
    const r = materialidadSchema.safeParse(materialidad({ rangoPieMin: 5, rangoPieMax: 3 }))
    expect(r.success).toBe(false)
    expect(r.error!.issues[0]!.path).toEqual(['rangoPieMax'])
  })

  it('acepta el rango en orden, y con un solo extremo cargado', () => {
    expect(materialidadSchema.safeParse(materialidad({ rangoPieMin: 3, rangoPieMax: 5 })).success).toBe(
      true,
    )
    expect(materialidadSchema.safeParse(materialidad({ rangoPieMin: 3 })).success).toBe(true)
  })
})

describe('schemas/muestreo', () => {
  it('acepta un muestreo con solo el nombre', () => {
    expect(configuracionMuestreoSchema.safeParse(muestreo()).success).toBe(true)
  })

  it('el tamaño y el rango son enteros positivos', () => {
    expect(configuracionMuestreoSchema.safeParse(muestreo({ tamanoMuestra: 30 })).success).toBe(true)
    expect(configuracionMuestreoSchema.safeParse(muestreo({ tamanoMuestra: 0 })).success).toBe(false)
    expect(configuracionMuestreoSchema.safeParse(muestreo({ tamanoMuestra: 2.5 })).success).toBe(false)
    expect(configuracionMuestreoSchema.safeParse(muestreo({ registroDesde: -1 })).success).toBe(false)
  })

  /** Más allá del mayor entero exacto de JavaScript, la semilla se redondearía y dejaría de reproducir la muestra. */
  it('la semilla es un entero exacto', () => {
    expect(configuracionMuestreoSchema.safeParse(muestreo({ semilla: 0 })).success).toBe(true)
    expect(configuracionMuestreoSchema.safeParse(muestreo({ semilla: Number.MAX_SAFE_INTEGER })).success).toBe(true)
    expect(configuracionMuestreoSchema.safeParse(muestreo({ semilla: Number.MAX_SAFE_INTEGER + 2 })).success).toBe(false)
  })

  it('el registro final no puede ser anterior al inicial', () => {
    const r = configuracionMuestreoSchema.safeParse(muestreo({ registroDesde: 9, registroHasta: 3 }))
    expect(r.success).toBe(false)
    expect(r.error!.issues[0]!.path).toEqual(['registroHasta'])
  })

  it('sin nombre no se guarda', () => {
    expect(configuracionMuestreoSchema.safeParse(muestreo({ nombre: '  ' })).success).toBe(false)
  })
})

/**
 * Montos con el tope de su columna `NUMERIC` (revisión de entradas, 2026-10-01): pasarse daba un 500. Límite y
 * límite + un centavo, como el resto del archivo.
 */
describe('montos con el tope de su columna', () => {
  const proyecto = (horasPresupuestadas: number) => ({
    nombre: 'P',
    razonSocial: 'R',
    fechaInicio: new Date(2026, 0, 1),
    fechaFin: new Date(2026, 5, 30),
    horasPresupuestadas,
    moneda: 'BOB',
    periodo: '2026-2',
  })
  const tiempo = (presupuesto: number) => ({
    presupuesto,
    moneda: null,
    fechaInicio: null,
    fechaFin: null,
    fechaTrabajoCampoInicio: null,
    fechaTrabajoCampoFin: null,
    fechaReunionCierreGerencia: null,
    sucursales: [],
    entregables: [],
  })
  const especifica = (saldo: number) => materialidad({ especificas: [{ cuenta: 'Caja', saldo }] })

  it('horas presupuestadas: NUMERIC(8,2)', () => {
    expect(proyectoEditarSchema.safeParse(proyecto(L.MAX_HORAS_PRESUPUESTADAS)).success).toBe(true)
    expect(proyectoEditarSchema.safeParse(proyecto(L.MAX_HORAS_PRESUPUESTADAS + 0.01)).success).toBe(false)
  })

  it('presupuesto de 2.2: NUMERIC(12,2)', () => {
    expect(tiempoRecursoSchema.safeParse(tiempo(L.MAX_PRESUPUESTO)).success).toBe(true)
    expect(tiempoRecursoSchema.safeParse(tiempo(L.MAX_PRESUPUESTO + 0.01)).success).toBe(false)
  })

  it('saldo de una materialidad específica: NUMERIC(16,2)', () => {
    expect(materialidadSchema.safeParse(especifica(1e13)).success).toBe(true)
    expect(materialidadSchema.safeParse(especifica(1e15)).success).toBe(false)
  })

  it('nombre de un ciclo: VARCHAR(150)', () => {
    expect(L.MAX_NOMBRE_CICLO).toBe(150)
  })
})

