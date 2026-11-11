import type { PuntajesRubrica } from '@/api/evaluaciones'

/** Puntaje máximo de cada criterio de la rúbrica (V73): cuatro de 25 suman 100. */
export const MAXIMO_CRITERIO = 25

/**
 * Los cuatro criterios de la rúbrica de evaluación del equipo, en el orden de la propuesta aprobada por el
 * Dr. Mendoza (2026-11-11). `corto` es el nombre en el desglose de la lista.
 */
export const CRITERIOS_RUBRICA: { clave: keyof PuntajesRubrica; nombre: string; corto: string }[] = [
  { clave: 'conocimiento', nombre: 'Conocimiento técnico y aplicación de las NIA', corto: 'Conocimiento' },
  { clave: 'papeles', nombre: 'Calidad y orden de los papeles de trabajo', corto: 'Papeles' },
  { clave: 'equipo', nombre: 'Trabajo en equipo y comunicación', corto: 'Equipo' },
  { clave: 'plazos', nombre: 'Cumplimiento de plazos y atención a las observaciones', corto: 'Plazos' },
]

/**
 * La nota de la rúbrica: la suma de los criterios, redondeada a dos decimales como la guarda el backend. Con algún
 * criterio sin puntaje, `null`.
 */
export function notaDeRubrica(p: Record<keyof PuntajesRubrica, number | null>): number | null {
  const valores = CRITERIOS_RUBRICA.map((c) => p[c.clave])
  if (valores.some((v) => v == null)) return null
  return Math.round((valores as number[]).reduce((a, b) => a + b, 0) * 100) / 100
}
