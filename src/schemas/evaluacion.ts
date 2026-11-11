import { z } from 'zod'
import { MAXIMO_CRITERIO } from '@/lib/rubrica'

/**
 * Un criterio de la rúbrica (V73): de 0 a 25. La columna es `NUMERIC(4,2)`, así que **se redondea a dos decimales al
 * guardar**; el frontend no deja escribir más de dos en vez de aceptarlos y perderlos en silencio.
 */
const criterio = z
  .number({ error: `Escribe un puntaje del 0 al ${MAXIMO_CRITERIO}` })
  .min(0, 'El puntaje mínimo es 0')
  .max(MAXIMO_CRITERIO, `El puntaje máximo es ${MAXIMO_CRITERIO}`)
  // La tolerancia es por el punto flotante: `22.55 * 100` da 2254.999…, no 2255.
  .refine((n) => Math.abs(n * 100 - Math.round(n * 100)) < 1e-6, {
    message: 'Como máximo dos decimales',
  })

/**
 * Evaluación de un miembro del proyecto con la rúbrica (V73, 2026-11-11). Espejo de `EvaluacionRequest` con
 * `puntajes`: la nota es la suma de los cuatro criterios y la calcula el backend.
 */
export const evaluacionSchema = z.object({
  usuarioId: z.number({ error: 'Elige a quién evaluar' }).int().positive(),
  puntajes: z.object({
    conocimiento: criterio,
    papeles: criterio,
    equipo: criterio,
    plazos: criterio,
  }),
  comentario: z
    .string()
    .trim()
    .max(5000, 'Máximo 5000 caracteres')
    .nullable()
    .transform((v) => v || null),
})

export type EvaluacionForm = z.infer<typeof evaluacionSchema>
