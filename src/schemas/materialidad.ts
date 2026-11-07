import { z } from 'zod'
import {
  MAX_CUENTA_ESPECIFICA,
  MAX_PUNTO_REFERENCIA,
  maximo,
  MAX_SALDO_ESPECIFICO,
  MAX_TEXTO_LARGO,
} from '@/schemas/limites'
import {
  motivoDesempenoFueraDeRango,
  motivoPorcentajeFueraDelRango,
  RANGO_DESEMPENO_PRIMERO,
} from '@/lib/materialidad'

/**
 * Sub-fase 4.1 — Materialidad (Figura 30).
 *
 * Este esquema **no existía**: el formulario mandaba lo que se escribiera sin
 * mirar nada (encontrado en la auditoría del 2026-09-08). Era el único, junto
 * con el de la configuración de muestreo, sin validación de cliente.
 *
 * Los valores van en **unidades de pantalla**, no de contrato: los porcentajes
 * como porcentaje (`5` = 5 %), tal como se escriben. La conversión a fracción
 * ocurre después, en `lib/materialidad`. Validar acá lo que el usuario ve es lo
 * que permite que el mensaje de error hable de lo que él escribió.
 *
 * Todo es opcional salvo los rangos: una fase se puede preparar a medio llenar
 * y el revisor la observa. Lo que sí se acota son los valores imposibles —un
 * porcentaje negativo, una base negativa— que el backend aceptaría en silencio
 * y darían un cálculo sin sentido.
 */
export const materialidadSchema = z
  .object({
    empresaPie: z.boolean(),
    puntoReferencia: z.string().trim().max(MAX_PUNTO_REFERENCIA, maximo(MAX_PUNTO_REFERENCIA)),
    valorBase: z.number({ error: 'Debe ser un número' }).min(0, 'No puede ser negativo').nullable(),
    rangoPieMin: z.number().min(0, 'No puede ser negativo').max(100, 'Máximo 100 %').nullable(),
    rangoPieMax: z.number().min(0, 'No puede ser negativo').max(100, 'Máximo 100 %').nullable(),
    porcentajeSeleccionado: z
      .number()
      .min(0, 'No puede ser negativo')
      .max(100, 'Máximo 100 %')
      .nullable(),
    valorRedondeado: z.number().min(0, 'No puede ser negativo').nullable(),
    rangoDesempenoMin: z
      .number()
      .min(0, 'No puede ser negativo')
      .max(100, 'Máximo 100 %')
      .nullable(),
    rangoDesempenoMax: z
      .number()
      .min(0, 'No puede ser negativo')
      .max(100, 'Máximo 100 %')
      .nullable(),
    porcentajeDesempeno: z
      .number()
      .min(0, 'No puede ser negativo')
      .max(100, 'Máximo 100 %')
      .nullable(),
    valorDesempenoRedondeado: z.number().min(0, 'No puede ser negativo').nullable(),
    // Un dato del auditor, sin reglas: puede ser negativo (una pérdida) y no entra en ningún cálculo.
    resultadoNormalizado: z.number().nullable().default(null),
    resultadoNormalizadoDesempeno: z.number().nullable().default(null),
    /**
     * El denominador de la materialidad específica: ingresos o total del activo. Tiene que ser **mayor
     * que cero** cuando se usa, porque va abajo de una división; vacío está bien mientras no haya cuentas.
     */
    baseMaterialidadEspecifica: z
      .number({ error: 'Debe ser un número' })
      .gt(0, 'Tiene que ser mayor que cero')
      .nullable(),
    /** V68 (NIA 320): opcional. */
    justificacion: z.string().trim().max(MAX_TEXTO_LARGO, maximo(MAX_TEXTO_LARGO)).default(''),
    /** V68 (NIA 450): % de la materialidad global, entre 1 % y 5 % (lo mismo que exige el backend). */
    porcentajeInsignificante: z
      .number()
      .min(1, 'Mínimo 1 %')
      .max(5, 'Máximo 5 %')
      .nullable()
      .default(null),
    /**
     * Una fila por cuenta.
     *
     * Las filas **del todo vacías se ignoran**: agregar una y no llenarla es lo más fácil del mundo, y no
     * tiene que impedir guardar el resto del formulario. Una fila **a medias** sí es un error, porque ahí
     * alguien empezó a escribir y se olvidó de lo otro.
     *
     * Va con `superRefine` y no con validaciones por campo para que el índice del error sea el de la fila
     * **tal como se ve en pantalla**: si se filtraran las vacías antes de validar, los índices se correrían
     * y el mensaje aparecería junto a la fila equivocada.
     */
    especificas: z
      .array(
        z.object({
          cuenta: z.string(),
          saldo: z.number().nullable(),
          resultadoNormalizado: z.number().nullable().default(null),
        }),
      )
      .default([])
      .superRefine((filas, ctx) => {
        filas.forEach((fila, i) => {
          const cuenta = fila.cuenta.trim()
          if (cuenta === '' && fila.saldo == null) return
          if (cuenta === '') {
            ctx.addIssue({ code: 'custom', path: [i, 'cuenta'], message: 'Indica la cuenta' })
          } else if (cuenta.length > MAX_CUENTA_ESPECIFICA) {
            ctx.addIssue({
              code: 'custom',
              path: [i, 'cuenta'],
              message: maximo(MAX_CUENTA_ESPECIFICA),
            })
          }
          if (fila.saldo == null) {
            ctx.addIssue({ code: 'custom', path: [i, 'saldo'], message: 'Indica el saldo' })
          } else if (fila.saldo < 0) {
            ctx.addIssue({ code: 'custom', path: [i, 'saldo'], message: 'No puede ser negativo' })
          } else if (fila.saldo > MAX_SALDO_ESPECIFICO) {
            ctx.addIssue({
              code: 'custom',
              path: [i, 'saldo'],
              message: 'Es más de lo que se puede guardar',
            })
          }
        })
      }),
  })
  // Un rango invertido no lo detecta el backend y deja el criterio al revés en
  // pantalla, sin error visible. Es el único cruce que hace falta.
  .refine((d) => d.rangoPieMin == null || d.rangoPieMax == null || d.rangoPieMax >= d.rangoPieMin, {
    message: 'El máximo del rango no puede ser menor que el mínimo',
    path: ['rangoPieMax'],
  })

  .refine(
    (d) =>
      d.rangoDesempenoMin == null ||
      d.rangoDesempenoMax == null ||
      d.rangoDesempenoMax >= d.rangoDesempenoMin,
    {
      message: 'El máximo del rango no puede ser menor que el mínimo',
      path: ['rangoDesempenoMax'],
    },
  )
  // El % seleccionado tiene que caer dentro del rango PIE elegido (2026-09-22). Va con `superRefine` y
  // no con `refine` porque el mensaje nombra los tres valores, y `refine` lo recibe fijo.
  .superRefine((d, ctx) => {
    const motivo = motivoPorcentajeFueraDelRango(
      d.porcentajeSeleccionado,
      d.rangoPieMin,
      d.rangoPieMax,
    )
    if (motivo) ctx.addIssue({ code: 'custom', message: motivo, path: ['porcentajeSeleccionado'] })

    // Lo mismo para el % de desempeño y su rango, y **el rango se elige primero** (2026-09-23): un % de
    // desempeño sin rango elegido no se puede guardar. Es el orden del ejemplo de la cátedra.
    const motivoDesempeno = motivoDesempenoFueraDeRango(
      d.porcentajeDesempeno,
      d.rangoDesempenoMin,
      d.rangoDesempenoMax,
    )
    if (motivoDesempeno) {
      ctx.addIssue({ code: 'custom', message: motivoDesempeno, path: ['porcentajeDesempeno'] })
    }
    if (
      d.porcentajeDesempeno != null &&
      (d.rangoDesempenoMin == null || d.rangoDesempenoMax == null)
    ) {
      ctx.addIssue({
        code: 'custom',
        message: RANGO_DESEMPENO_PRIMERO,
        path: ['rangoDesempenoMin'],
      })
    }
  })

export type MaterialidadForm = z.infer<typeof materialidadSchema>
