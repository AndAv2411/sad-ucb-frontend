import { z } from 'zod'

import { MAX_REFERENCIA_NIA } from './limites'

/**
 * Fila de la matriz de riesgos (sub-fase 4.3).
 *
 * Espejo de `RiesgoRequest`: lo único obligatorio es la `descripcion`
 * (`@NotBlank`); impacto y probabilidad son `@Min(1) @Max(5)` pero **nullables**
 * — un riesgo se puede anotar antes de haberlo evaluado, y recién después
 * puntuarlo.
 *
 * `puntuacion` no está acá a propósito: la calcula el backend como columna
 * generada. Mandarla sería inventar un dato que el servidor va a ignorar.
 */
const nivel = z
  .number({ error: 'Elige un valor del 1 al 5' })
  .int()
  .min(1, 'Mínimo 1')
  .max(5, 'Máximo 5')
  .nullable()

/**
 * Niveles del modelo de riesgo de auditoría. Opcionales como impacto y probabilidad: un riesgo se
 * anota antes de valorarlo. El inherente y el de incorrección material **no están acá**: los deriva
 * el sistema (ver `lib/riesgo.ts`).
 */
const nivelRiesgo = z.enum(['ALTO', 'MODERADO', 'BAJO']).nullable()

export const riesgoSchema = z.object({
  descripcion: z.string().trim().min(1, 'Describe el riesgo').max(5000, 'Máximo 5000 caracteres'),
  cicloId: z.number().int().positive().nullable(),
  manejoRiesgo: z.enum(['MITIGAR', 'ACEPTAR', 'TRANSFERIR', 'EVITAR']).nullable(),
  impacto: nivel,
  probabilidad: nivel,
  estrategiaControl: z.string().trim().max(5000, 'Máximo 5000 caracteres').nullable(),
  comentarios: z.string().trim().max(5000, 'Máximo 5000 caracteres').nullable(),
  justificacionNivel: z.string().trim().max(5000, 'Máximo 5000 caracteres').nullable(),
  referenciaNia: z
    .string()
    .trim()
    .max(MAX_REFERENCIA_NIA, `Máximo ${MAX_REFERENCIA_NIA} caracteres`)
    .nullable(),
  riesgoControl: nivelRiesgo,
  riesgoDeteccion: nivelRiesgo,
})

export type RiesgoForm = z.infer<typeof riesgoSchema>

export const MANEJOS: {
  valor: 'MITIGAR' | 'ACEPTAR' | 'TRANSFERIR' | 'EVITAR'
  etiqueta: string
}[] = [
  { valor: 'MITIGAR', etiqueta: 'Mitigar' },
  { valor: 'ACEPTAR', etiqueta: 'Aceptar' },
  { valor: 'TRANSFERIR', etiqueta: 'Transferir' },
  { valor: 'EVITAR', etiqueta: 'Evitar' },
]

/** Opciones 1–5 para impacto y probabilidad. */
export const NIVELES_OPCIONES: { valor: number; etiqueta: string }[] = [1, 2, 3, 4, 5].map((n) => ({
  valor: n,
  etiqueta: String(n),
}))
