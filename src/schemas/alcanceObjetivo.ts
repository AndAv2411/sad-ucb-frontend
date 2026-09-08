import { z } from 'zod'

/**
 * Sub-fase 2.1 — Alcance y objetivos (Figura 23).
 *
 * Los tres textos son opcionales en el backend; lo único obligatorio es el
 * `nombre` de un miembro que sí esté en la lista (`@NotBlank` en
 * `MiembroEquipoDto`). Cargo y responsabilidad pueden ir vacíos.
 */
export const miembroEquipoSchema = z.object({
  nombre: z.string().trim().min(1, 'El nombre del integrante es obligatorio'),
  cargo: z.string().trim().max(200, 'Máximo 200 caracteres').nullable(),
  responsabilidad: z.string().trim().max(500, 'Máximo 500 caracteres').nullable(),
  // `short` en el backend, no admite null: se deriva de la posición en la lista.
  orden: z.number().int(),
})

export const alcanceObjetivoSchema = z.object({
  objetivoPrincipal: z.string().trim().max(5000, 'Máximo 5000 caracteres'),
  objetivosEspecificos: z.string().trim().max(5000, 'Máximo 5000 caracteres'),
  alcanceTrabajo: z.string().trim().max(5000, 'Máximo 5000 caracteres'),
  equipo: z.array(miembroEquipoSchema),
})

export type AlcanceObjetivoForm = z.infer<typeof alcanceObjetivoSchema>
