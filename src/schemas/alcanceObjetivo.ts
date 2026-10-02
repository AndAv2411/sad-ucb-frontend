import { z } from 'zod'
import {
  MAX_EQUIPO_CARGO,
  MAX_EQUIPO_NOMBRE,
  MAX_EQUIPO_RESPONSABILIDAD,
  MAX_TEXTO_LARGO,
  maximo,
} from '@/schemas/limites'

/**
 * Sub-fase 2.1 — Alcance y objetivos (Figura 23).
 *
 * Los tres textos son opcionales en el backend; lo único obligatorio es el
 * `nombre` de un miembro que sí esté en la lista (`@NotBlank` en
 * `MiembroEquipoDto`). Cargo y responsabilidad pueden ir vacíos.
 *
 * Los topes del equipo salen de `equipo_encargo` (`VARCHAR(150)`, `(100)` y
 * `(255)`). Hasta el 2026-09-08 acá decían 200 y 500 — más de lo que la columna
 * aguanta, o sea un `500` opaco esperando a alguien que escribiera un cargo
 * largo. Ver `schemas/limites`.
 */
export const miembroEquipoSchema = z.object({
  nombre: z
    .string()
    .trim()
    .min(1, 'El nombre del integrante es obligatorio')
    .max(MAX_EQUIPO_NOMBRE, maximo(MAX_EQUIPO_NOMBRE)),
  cargo: z.string().trim().max(MAX_EQUIPO_CARGO, maximo(MAX_EQUIPO_CARGO)).nullable(),
  responsabilidad: z
    .string()
    .trim()
    .max(MAX_EQUIPO_RESPONSABILIDAD, maximo(MAX_EQUIPO_RESPONSABILIDAD))
    .nullable(),
  // `short` en el backend, no admite null: se deriva de la posición en la lista.
  orden: z.number().int(),
})

export const alcanceObjetivoSchema = z.object({
  objetivoPrincipal: z.string().trim().max(MAX_TEXTO_LARGO, maximo(MAX_TEXTO_LARGO)),
  objetivosEspecificos: z.string().trim().max(MAX_TEXTO_LARGO, maximo(MAX_TEXTO_LARGO)),
  alcanceTrabajo: z.string().trim().max(MAX_TEXTO_LARGO, maximo(MAX_TEXTO_LARGO)),
  enfoqueAuditoria: z.string().trim().max(MAX_TEXTO_LARGO, maximo(MAX_TEXTO_LARGO)),
  equipo: z.array(miembroEquipoSchema),
})

export type AlcanceObjetivoForm = z.infer<typeof alcanceObjetivoSchema>
