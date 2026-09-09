import { z } from 'zod'
import { MAX_RAZON_SOCIAL_COMPETIDOR, MAX_TEXTO_LARGO, maximo } from '@/schemas/limites'

/**
 * Sub-fase 1.1 — Entorno externo (Figura 21).
 *
 * Los tres campos de texto son opcionales en el backend (sin `@NotBlank`):
 * una fase puede prepararse a medio llenar y el revisor la observa si falta
 * algo. Lo único obligatorio es la `razonSocial` de un competidor que sí esté
 * en la lista.
 *
 * Los tres textos largos son columnas `TEXT` de verdad; el tope de la razón
 * social, en cambio, lo impone la base (`VARCHAR(200)`) — ver `schemas/limites`.
 */
export const competidorSchema = z.object({
  razonSocial: z
    .string()
    .trim()
    .min(1, 'La razón social del competidor es obligatoria')
    .max(MAX_RAZON_SOCIAL_COMPETIDOR, maximo(MAX_RAZON_SOCIAL_COMPETIDOR)),
  orden: z.number().nullable(),
})

export const entornoExternoSchema = z.object({
  sectorEconomico: z.string().trim().max(MAX_TEXTO_LARGO, maximo(MAX_TEXTO_LARGO)),
  marcoRegulatorioEspecifico: z.string().trim().max(MAX_TEXTO_LARGO, maximo(MAX_TEXTO_LARGO)),
  factoresEconomicosActuales: z.string().trim().max(MAX_TEXTO_LARGO, maximo(MAX_TEXTO_LARGO)),
  competidores: z.array(competidorSchema),
})

export type EntornoExternoForm = z.infer<typeof entornoExternoSchema>
