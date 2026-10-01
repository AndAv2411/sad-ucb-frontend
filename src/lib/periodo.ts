/**
 * Período académico de un proyecto: la cohorte a la que pertenece.
 *
 * Formato canónico `AAAA-N`, con `N` igual a 1 o 2 — el backend lo valida con
 * un `@Pattern` y un `CHECK` en la columna, y **rechaza cualquier otra cosa**,
 * incluido un espacio al final. Por eso la UI no deja escribirlo a mano: se
 * arma eligiendo año y semestre, y así no hay forma de producir un valor
 * inválido.
 */

export const FORMATO_PERIODO = /^(\d{4})-([12])$/

/**
 * Valor reservado del backend para pedir los proyectos **sin período asignado**
 * (los creados antes de que existiera el campo).
 *
 * No es un período: no sale de `GET /proyectos/periodos` —que solo lista
 * cohortes reales— y hay que agregarlo a mano al desplegable. Mandado como
 * `?periodo=SIN_PERIODO`, el backend lo traduce a `periodo IS NULL`.
 */
export const SIN_PERIODO = 'SIN_PERIODO'

export interface PartesPeriodo {
  anio: number
  semestre: 1 | 2
}

export function unirPeriodo({ anio, semestre }: PartesPeriodo): string {
  return `${anio}-${semestre}`
}

/** `null` si el texto no tiene el formato canónico (por ejemplo, un dato viejo). */
export function partirPeriodo(periodo: string | null | undefined): PartesPeriodo | null {
  const m = periodo ? FORMATO_PERIODO.exec(periodo) : null
  return m ? { anio: Number(m[1]), semestre: Number(m[2]) as 1 | 2 } : null
}

/**
 * El período en curso, para preseleccionarlo al crear un proyecto.
 *
 * El corte se pone en julio: enero–junio es el primer semestre y julio–diciembre
 * el segundo. Es una aproximación al calendario de la UCB, no una regla del
 * dominio — por eso el usuario siempre puede cambiarlo, y por eso el backend no
 * deriva el período de `fechaInicio`.
 */
export function periodoActual(hoy: Date = new Date()): string {
  return unirPeriodo({ anio: hoy.getFullYear(), semestre: hoy.getMonth() < 6 ? 1 : 2 })
}

/** Etiqueta legible para menús: `"2026-2"` → `"2026 · II semestre"`. */
export function etiquetaPeriodo(periodo: string): string {
  const partes = partirPeriodo(periodo)
  if (!partes) return periodo
  return `${partes.anio} · ${partes.semestre === 1 ? 'I' : 'II'} semestre`
}

/**
 * Años ofrecidos al crear un proyecto: los cinco anteriores, el actual y los
 * tres siguientes.
 *
 * Los anteriores porque un encargo puede haber empezado antes de cargarse en
 * el sistema y tiene que quedar con su gestión real (auditoría, 2026-09-30); los
 * siguientes para poder planificar con margen (en 2026 llega hasta 2029). Es
 * una ventana relativa y no un año fijo, para que no haya que tocarla cada año.
 */
export const ANIOS_HACIA_ADELANTE = 3
export const ANIOS_HACIA_ATRAS = 5

export function aniosDisponibles(hoy: Date = new Date()): number[] {
  const actual = hoy.getFullYear()
  return Array.from(
    { length: ANIOS_HACIA_ATRAS + ANIOS_HACIA_ADELANTE + 1 },
    (_, i) => actual - ANIOS_HACIA_ATRAS + i,
  )
}
