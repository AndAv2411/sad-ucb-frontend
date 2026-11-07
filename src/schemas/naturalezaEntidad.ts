import { z } from 'zod'
import { MAX_TEXTO_LARGO, maximo } from '@/schemas/limites'

/**
 * Sub-fase 1.2 — Naturaleza de la entidad (Figura 22).
 *
 * Los tres campos son opcionales en el backend (`NaturalezaEntidadRequest` no
 * lleva `@NotBlank`): una fase puede prepararse a medio llenar y el revisor la
 * observa si falta algo.
 *
 * Las tres columnas son `TEXT`, así que el tope de 5000 lo pone la UI para
 * evitar pegar un documento entero por accidente.
 *
 * No siempre fue así: `estructuraPropiedad` era `VARCHAR(60)` —menos que una
 * frase— y este esquema permitía 5000, con lo que escribir una respuesta normal
 * daba un `500` opaco. El backend la igualó a sus hermanas en la migración V16
 * (2026-09-09) y el campo volvió a ser de texto largo.
 */
export const naturalezaEntidadSchema = z.object({
  actividadPrincipal: z.string().trim().max(MAX_TEXTO_LARGO, maximo(MAX_TEXTO_LARGO)),
  estructuraPropiedad: z.string().trim().max(MAX_TEXTO_LARGO, maximo(MAX_TEXTO_LARGO)),
  principalesClientes: z.string().trim().max(MAX_TEXTO_LARGO, maximo(MAX_TEXTO_LARGO)),
  /** V69 (NIA 315 y 550). */
  entornoTi: z.string().trim().max(MAX_TEXTO_LARGO, maximo(MAX_TEXTO_LARGO)).default(''),
  partesRelacionadas: z.string().trim().max(MAX_TEXTO_LARGO, maximo(MAX_TEXTO_LARGO)).default(''),
})

export type NaturalezaEntidadForm = z.infer<typeof naturalezaEntidadSchema>
