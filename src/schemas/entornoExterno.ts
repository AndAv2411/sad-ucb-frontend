import { z } from 'zod'

/**
 * Sub-fase 1.1 — Entorno externo (Figura 21).
 *
 * Los tres campos de texto son opcionales en el backend (sin `@NotBlank`):
 * una fase puede prepararse a medio llenar y el revisor la observa si falta
 * algo. Lo único obligatorio es la `razonSocial` de un competidor que sí esté
 * en la lista.
 */
export const competidorSchema = z.object({
  razonSocial: z.string().trim().min(1, 'La razón social del competidor es obligatoria'),
  orden: z.number().nullable(),
})

export const entornoExternoSchema = z.object({
  sectorEconomico: z.string().trim().max(5000, 'Máximo 5000 caracteres'),
  marcoRegulatorioEspecifico: z.string().trim().max(5000, 'Máximo 5000 caracteres'),
  factoresEconomicosActuales: z.string().trim().max(5000, 'Máximo 5000 caracteres'),
  competidores: z.array(competidorSchema),
})

export type EntornoExternoForm = z.infer<typeof entornoExternoSchema>
