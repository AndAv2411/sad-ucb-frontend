import { z } from 'zod'
import { MAX_ESTRUCTURA_PROPIEDAD, MAX_TEXTO_LARGO, maximo } from '@/schemas/limites'

/**
 * Sub-fase 1.2 — Naturaleza de la entidad (Figura 22).
 *
 * Los tres campos son opcionales en el backend (`NaturalezaEntidadRequest` no
 * lleva `@NotBlank`): una fase puede prepararse a medio llenar y el revisor la
 * observa si falta algo.
 *
 * ⚠️ **`estructuraPropiedad` no es texto libre largo**: la columna es
 * `VARCHAR(60)`. Hasta el 2026-09-08 este esquema permitía 5000 caracteres y
 * afirmaba en un comentario que las tres columnas eran `TEXT` — era falso, y el
 * resultado era un `500` opaco en cuanto alguien escribía una frase normal. Ver
 * `schemas/limites`.
 */
export const naturalezaEntidadSchema = z.object({
  actividadPrincipal: z.string().trim().max(MAX_TEXTO_LARGO, maximo(MAX_TEXTO_LARGO)),
  estructuraPropiedad: z
    .string()
    .trim()
    .max(MAX_ESTRUCTURA_PROPIEDAD, maximo(MAX_ESTRUCTURA_PROPIEDAD)),
  principalesClientes: z.string().trim().max(MAX_TEXTO_LARGO, maximo(MAX_TEXTO_LARGO)),
})

export type NaturalezaEntidadForm = z.infer<typeof naturalezaEntidadSchema>
