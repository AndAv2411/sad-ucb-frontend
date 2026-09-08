import { z } from 'zod'

/**
 * Sub-fase 1.2 — Naturaleza de la entidad (Figura 22).
 *
 * Los tres campos son opcionales en el backend (`NaturalezaEntidadRequest` no
 * lleva `@NotBlank`): una fase puede prepararse a medio llenar y el revisor la
 * observa si falta algo. El límite de 5000 es el mismo criterio que en 1.1 —
 * son columnas `TEXT`, así que el tope lo pone la UI para evitar pegar un
 * documento entero por accidente.
 */
export const naturalezaEntidadSchema = z.object({
  actividadPrincipal: z.string().trim().max(5000, 'Máximo 5000 caracteres'),
  estructuraPropiedad: z.string().trim().max(5000, 'Máximo 5000 caracteres'),
  principalesClientes: z.string().trim().max(5000, 'Máximo 5000 caracteres'),
})

export type NaturalezaEntidadForm = z.infer<typeof naturalezaEntidadSchema>
