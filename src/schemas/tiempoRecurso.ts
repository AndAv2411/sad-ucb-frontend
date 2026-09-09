import { z } from 'zod'
import { MAX_NOMBRE_SUCURSAL, maximo } from '@/schemas/limites'

/**
 * Sub-fase 2.2 — Tiempo y recursos (Figura 24).
 *
 * Todo es opcional en el backend salvo el `nombreSucursal` de una sucursal que
 * sí esté en la lista (`@NotBlank` en `SucursalDto`). Las fechas se manejan
 * como `Date` en el formulario y se serializan a "YYYY-MM-DD" al enviar.
 *
 * Las tres parejas de fechas se validan entre sí para no mandar rangos
 * imposibles: el backend no las cruza, así que este es el único control.
 *
 * El tope del nombre de sucursal lo impone la columna (`VARCHAR(150)`) — ver
 * `schemas/limites`.
 */
export const sucursalSchema = z.object({
  nombreSucursal: z
    .string()
    .trim()
    .min(1, 'El nombre de la sucursal es obligatorio')
    .max(MAX_NOMBRE_SUCURSAL, maximo(MAX_NOMBRE_SUCURSAL)),
  orden: z.number().int(),
})

export const tiempoRecursoSchema = z
  .object({
    presupuesto: z
      .number({ error: 'Debe ser un número' })
      .min(0, 'No puede ser negativo')
      .nullable(),
    moneda: z.enum(['BOB', 'USD']).nullable(),
    fechaInicio: z.date().nullable(),
    fechaFin: z.date().nullable(),
    fechaTrabajoCampoInicio: z.date().nullable(),
    fechaTrabajoCampoFin: z.date().nullable(),
    fechaReunionCierreGerencia: z.date().nullable(),
    sucursales: z.array(sucursalSchema),
    entregables: z.array(z.enum(['DICTAMEN', 'CARTA_CONTROL_INTERNO', 'INFORME_FISCAL'])),
  })
  .refine((d) => !d.fechaInicio || !d.fechaFin || d.fechaFin >= d.fechaInicio, {
    message: 'La fecha de fin no puede ser anterior a la de inicio',
    path: ['fechaFin'],
  })
  .refine(
    (d) =>
      !d.fechaTrabajoCampoInicio ||
      !d.fechaTrabajoCampoFin ||
      d.fechaTrabajoCampoFin >= d.fechaTrabajoCampoInicio,
    {
      message: 'El fin del trabajo de campo no puede ser anterior a su inicio',
      path: ['fechaTrabajoCampoFin'],
    },
  )

export type TiempoRecursoForm = z.infer<typeof tiempoRecursoSchema>
