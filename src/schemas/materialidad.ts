import { z } from 'zod'
import { MAX_PUNTO_REFERENCIA, maximo } from '@/schemas/limites'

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
    porcentajeDesempeno: z
      .number()
      .min(0, 'No puede ser negativo')
      .max(100, 'Máximo 100 %')
      .nullable(),
    valorDesempenoRedondeado: z.number().min(0, 'No puede ser negativo').nullable(),
  })
  // Un rango invertido no lo detecta el backend y deja el criterio al revés en
  // pantalla, sin error visible. Es el único cruce que hace falta.
  .refine((d) => d.rangoPieMin == null || d.rangoPieMax == null || d.rangoPieMax >= d.rangoPieMin, {
    message: 'El máximo del rango no puede ser menor que el mínimo',
    path: ['rangoPieMax'],
  })

export type MaterialidadForm = z.infer<typeof materialidadSchema>
