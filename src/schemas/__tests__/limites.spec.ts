import { describe, expect, it } from 'vitest'
import { competidorSchema } from '@/schemas/entornoExterno'
import { naturalezaEntidadSchema } from '@/schemas/naturalezaEntidad'
import { miembroEquipoSchema } from '@/schemas/alcanceObjetivo'
import { sucursalSchema } from '@/schemas/tiempoRecurso'
import { materialidadSchema } from '@/schemas/materialidad'
import { configuracionMuestreoSchema } from '@/schemas/muestreo'
import { riesgoSchema } from '@/schemas/riesgo'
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
  materialidadEjecucion: null,
  incorreccionEsperada: null,
  riesgoIncorreccionMaterial: null,
  otrosProcedimientosSustantivos: false,
  finalidadPrueba: '',
  cuentaExaminada: '',
  objetivoPrueba: '',
  poblacionProbada: '',
  unidadMuestreo: '',
  procedimiento: '',
  definicionError: '',
  justificacion: '',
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
    [
      '4.3 riesgo.categoria',
      L.MAX_CATEGORIA_RIESGO,
      (v) =>
        riesgoSchema.safeParse({
          descripcion: 'x',
          categoria: v,
          manejoRiesgo: null,
          impacto: null,
          probabilidad: null,
          estrategiaControl: null,
          comentarios: null,
          referenciaNia: null,
          riesgoControl: null,
          riesgoDeteccion: null,
        }),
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
  it('acepta la configuración vacía', () => {
    expect(configuracionMuestreoSchema.safeParse(muestreo()).success).toBe(true)
  })

  /**
   * El enum es ALTO | MODERADO | BAJO. "MEDIO" parece razonable y no lo es —
   * mandarlo hace responder 500 al backend, no 400.
   */
  it('rechaza un nivel de riesgo que no está en el enum', () => {
    expect(
      configuracionMuestreoSchema.safeParse(muestreo({ riesgoIncorreccionMaterial: 'MODERADO' }))
        .success,
    ).toBe(true)
    expect(
      configuracionMuestreoSchema.safeParse(muestreo({ riesgoIncorreccionMaterial: 'MEDIO' }))
        .success,
    ).toBe(false)
  })

  /** El backend exige la materialidad de ejecución positiva: cero no sirve para dividir. */
  it('la materialidad de ejecución tiene que ser mayor que cero', () => {
    expect(configuracionMuestreoSchema.safeParse(muestreo({ materialidadEjecucion: 1 })).success).toBe(true)
    expect(configuracionMuestreoSchema.safeParse(muestreo({ materialidadEjecucion: 0 })).success).toBe(false)
    expect(configuracionMuestreoSchema.safeParse(muestreo({ materialidadEjecucion: -5 })).success).toBe(false)
  })

  /** Esperar cero errores es lo habitual: la incorrección esperada puede ser 0, pero no negativa. */
  it('la incorrección esperada puede ser cero, pero no negativa', () => {
    expect(configuracionMuestreoSchema.safeParse(muestreo({ incorreccionEsperada: 0 })).success).toBe(true)
    expect(configuracionMuestreoSchema.safeParse(muestreo({ incorreccionEsperada: -1 })).success).toBe(false)
  })

  /** `NUMERIC(14,2)`: doce cifras enteras. Pasarse desbordaría la columna. */
  it('los montos no pasan de lo que cabe en la columna', () => {
    expect(
      configuracionMuestreoSchema.safeParse(muestreo({ materialidadEjecucion: L.MAX_MONTO_MUESTREO })).success,
    ).toBe(true)
    expect(
      configuracionMuestreoSchema.safeParse(muestreo({ materialidadEjecucion: 1_000_000_000_000 })).success,
    ).toBe(false)
    expect(
      configuracionMuestreoSchema.safeParse(muestreo({ incorreccionEsperada: 1_000_000_000_000 })).success,
    ).toBe(false)
  })
})
