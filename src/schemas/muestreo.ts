import { z } from 'zod'
import {
  MAX_DESVIACIONES_ESPERADAS,
  MAX_FACTOR_CONFIANZA,
  MAX_POBLACION_NOMBRE,
  MAX_REDUCCION_RIESGO,
  MAX_TEXTO_LARGO,
  maximo,
} from '@/schemas/limites'

/**
 * Sub-fase 4.2 — Configuración del muestreo (paso B).
 *
 * Este esquema **no existía**: el formulario mandaba lo que se escribiera
 * (encontrado en la auditoría del 2026-09-08).
 *
 * Acá el backend **sí** valida los largos (`@Size` en el DTO), así que pasarse
 * daba un `400` con su motivo y no un `500` como en las fases 1 y 2. Aun así
 * conviene atajarlo antes: el mensaje del servidor llega en un toast y sin
 * señalar el campo, mientras que este marca el input que está mal.
 *
 * Ojo con `factorConfianza` y `desviacionesEsperadas`: son **texto**, no
 * números, aunque contengan cifras. Así están en la base (`VARCHAR(20)` y
 * `VARCHAR(60)`) y así los espera el contrato — el auditor a veces escribe
 * "2.31" y a veces "2,31 (90 %)".
 */
export const configuracionMuestreoSchema = z.object({
  valorMonetarioPoblacion: z
    .number({ error: 'Debe ser un número' })
    .min(0, 'No puede ser negativo')
    .nullable(),
  materialidadEjecucion: z
    .number({ error: 'Debe ser un número' })
    .min(0, 'No puede ser negativo')
    .nullable(),
  factorConfianza: z.string().trim().max(MAX_FACTOR_CONFIANZA, maximo(MAX_FACTOR_CONFIANZA)),
  justificacionFactorConfianza: z.string().trim().max(MAX_TEXTO_LARGO, maximo(MAX_TEXTO_LARGO)),
  desviacionesEsperadas: z
    .string()
    .trim()
    .max(MAX_DESVIACIONES_ESPERADAS, maximo(MAX_DESVIACIONES_ESPERADAS)),
  riesgoIncorreccionMaterial: z.enum(['ALTO', 'MODERADO', 'BAJO']).nullable(),
  reduccionRiesgoPruebasControles: z
    .string()
    .trim()
    .max(MAX_REDUCCION_RIESGO, maximo(MAX_REDUCCION_RIESGO)),
  reduccionRiesgoOtrosProcedimientos: z
    .string()
    .trim()
    .max(MAX_REDUCCION_RIESGO, maximo(MAX_REDUCCION_RIESGO)),
})

export type ConfiguracionMuestreoForm = z.infer<typeof configuracionMuestreoSchema>

/**
 * Nombre con el que se rotula la población importada (`muestreo.poblacion_nombre`,
 * `VARCHAR(150)`). Va aparte porque se escribe en el paso A, no en el B.
 */
export const nombrePoblacionSchema = z
  .string()
  .trim()
  .max(MAX_POBLACION_NOMBRE, maximo(MAX_POBLACION_NOMBRE))
