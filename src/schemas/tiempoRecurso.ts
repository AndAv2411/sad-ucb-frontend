import { z } from 'zod'
import { MAX_NOMBRE_SUCURSAL, MAX_PRESUPUESTO, maximo } from '@/schemas/limites'
import { errorDuracion, errorFechaFueraDeRango } from '@/lib/fecha'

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
      .max(MAX_PRESUPUESTO, 'No puede superar 9.999.999.999,99')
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
  // Piso, techo y duración máxima (2026-10-01), iguales que en el backend (`FechasRazonables`).
  .superRefine((d, ctx) => {
    const FECHAS = [
      'fechaInicio',
      'fechaFin',
      'fechaTrabajoCampoInicio',
      'fechaTrabajoCampoFin',
      'fechaReunionCierreGerencia',
    ] as const
    for (const clave of FECHAS) {
      const error = errorFechaFueraDeRango(d[clave])
      if (error) ctx.addIssue({ code: 'custom', path: [clave], message: error })
    }
    const encargo = errorDuracion(d.fechaInicio, d.fechaFin)
    if (encargo)
      ctx.addIssue({
        code: 'custom',
        path: ['fechaFin'],
        message: `El encargo ${encargo.toLowerCase()}`,
      })
    const campo = errorDuracion(d.fechaTrabajoCampoInicio, d.fechaTrabajoCampoFin)
    if (campo) {
      ctx.addIssue({
        code: 'custom',
        path: ['fechaTrabajoCampoFin'],
        message: `El trabajo de campo ${campo.toLowerCase()}`,
      })
    }
  })

export type TiempoRecursoForm = z.infer<typeof tiempoRecursoSchema>
