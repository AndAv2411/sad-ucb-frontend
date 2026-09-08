import { z } from 'zod'

/**
 * Nota de desempeño de un miembro del proyecto. Espejo de `EvaluacionRequest`.
 *
 * `nota` es `@Min(0) @Max(100)` en el backend y la columna es `NUMERIC(5,2)`
 * desde la migración V5, así que **se redondea a dos decimales al guardar**:
 * mandar 85.555 devuelve 85.555 en la respuesta del POST —que solo hace eco del
 * objeto en memoria— pero al releer el registro figura 85.56. Para que lo que
 * se ve sea lo que quedó guardado, el frontend no deja escribir más de dos
 * decimales en vez de aceptarlos y perderlos en silencio.
 */
export const evaluacionSchema = z.object({
  usuarioId: z.number({ error: 'Elige a quién evaluar' }).int().positive(),
  nota: z
    .number({ error: 'Escribe una nota del 0 al 100' })
    .min(0, 'La nota mínima es 0')
    .max(100, 'La nota máxima es 100')
    // La tolerancia es por el punto flotante: `85.55 * 100` da 8554.999…, no 8555.
    .refine((n) => Math.abs(n * 100 - Math.round(n * 100)) < 1e-6, {
      message: 'Como máximo dos decimales',
    }),
  comentario: z
    .string()
    .trim()
    .max(5000, 'Máximo 5000 caracteres')
    .nullable()
    .transform((v) => v || null),
})

export type EvaluacionForm = z.infer<typeof evaluacionSchema>
