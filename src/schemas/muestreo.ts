import { z } from 'zod'
import { MAX_POBLACION_NOMBRE, MAX_TEXTO_LARGO, maximo } from '@/schemas/limites'

/**
 * Sub-fase 4.2 — un muestreo (backend V39, 2026-09-30): el nombre, la ficha de la prueba y los
 * parámetros del sorteo, los mismos que pide IDEA. No hay ningún cálculo: el tamaño lo escribe el
 * auditor.
 */
const texto = z.string().trim().max(MAX_TEXTO_LARGO, maximo(MAX_TEXTO_LARGO))

/** Un entero positivo o vacío. */
const enteroPositivo = z
  .number({ error: 'Debe ser un número' })
  .int('Tiene que ser un número entero')
  .positive('Tiene que ser mayor que cero')
  .nullable()

export const configuracionMuestreoSchema = z
  .object({
    nombre: z
      .string()
      .trim()
      .min(1, 'Ponle un nombre al muestreo')
      .max(MAX_POBLACION_NOMBRE, maximo(MAX_POBLACION_NOMBRE)),
    finalidadPrueba: texto,
    cuentaExaminada: texto,
    objetivoPrueba: texto,
    poblacionProbada: texto,
    unidadMuestreo: texto,
    procedimiento: texto,
    definicionError: texto,
    justificacion: texto,
    tamanoMuestra: enteroPositivo,
    // El tope es el mayor entero exacto de JavaScript: más allá, el número se redondearía al guardarlo y
    // la semilla dejaría de reproducir la muestra.
    semilla: z
      .number({ error: 'Debe ser un número' })
      .int('Tiene que ser un número entero')
      .min(0, 'No puede ser negativa')
      .max(Number.MAX_SAFE_INTEGER, 'Es demasiado grande')
      .nullable(),
    registroDesde: enteroPositivo,
    registroHasta: enteroPositivo,
    permitirDuplicados: z.boolean(),
  })
  .refine((d) => d.registroDesde == null || d.registroHasta == null || d.registroDesde <= d.registroHasta, {
    message: 'El registro final no puede ser anterior al inicial',
    path: ['registroHasta'],
  })

export type ConfiguracionMuestreoForm = z.infer<typeof configuracionMuestreoSchema>

/** Nombre con el que se rotula la población importada (`VARCHAR(150)`). */
export const nombrePoblacionSchema = z.string().trim().max(MAX_POBLACION_NOMBRE, maximo(MAX_POBLACION_NOMBRE))

/** El nombre de un muestreo nuevo. */
export const nombreMuestreoSchema = z
  .string()
  .trim()
  .min(1, 'Ponle un nombre al muestreo')
  .max(MAX_POBLACION_NOMBRE, maximo(MAX_POBLACION_NOMBRE))
