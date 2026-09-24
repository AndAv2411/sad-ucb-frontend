import { z } from 'zod'
import {
  MAX_MONTO_MUESTREO,
  MAX_POBLACION_NOMBRE,
  MAX_TEXTO_LARGO,
  maximo,
} from '@/schemas/limites'

/**
 * Sub-fase 4.2 — Configuración del muestreo (paso B).
 *
 * Desde el 2026-09-22 el cuestionario son cuatro decisiones más la justificación (NIA 530); el factor de
 * confiabilidad, el intervalo y el tamaño los deriva el backend. Acá no hay ningún texto con cifras dentro: los
 * dos montos son números, el riesgo es un nivel y lo de "otros procedimientos" es un sí o un no.
 *
 * Los montos son `NUMERIC(14,2)`: pasarse de doce cifras enteras desborda la columna, así que se ataja acá con un
 * mensaje que señala el campo. La materialidad tiene que ser **mayor que cero** (el backend la exige positiva) y la
 * incorrección esperada puede ser cero.
 */
const monto = z
  .number({ error: 'Debe ser un número' })
  .max(MAX_MONTO_MUESTREO, 'Es demasiado grande: máximo 999.999.999.999,99')

/** Los textos libres de la ficha y la justificación: columnas TEXT, con el tope de cordura de la UI. */
const texto = z.string().trim().max(MAX_TEXTO_LARGO, maximo(MAX_TEXTO_LARGO))

export const configuracionMuestreoSchema = z.object({
  materialidadEjecucion: monto.gt(0, 'Tiene que ser mayor que cero').nullable(),
  incorreccionEsperada: monto.min(0, 'No puede ser negativa').nullable(),
  riesgoIncorreccionMaterial: z.enum(['ALTO', 'MODERADO', 'BAJO']).nullable(),
  otrosProcedimientosSustantivos: z.boolean(),
  finalidadPrueba: texto,
  cuentaExaminada: texto,
  objetivoPrueba: texto,
  poblacionProbada: texto,
  unidadMuestreo: texto,
  procedimiento: texto,
  definicionError: texto,
  justificacion: texto,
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
