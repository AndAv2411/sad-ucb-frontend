/**
 * Formateo de fechas para la UI.
 *
 * El backend manda `TIMESTAMPTZ` en UTC (formato ISO 8601 con `Z` u offset).
 * El frontend siempre muestra en la zona horaria de Bolivia.
 * Se usa `Intl` nativo — sin dependencias. Si en el futuro hace falta
 * aritmética de fechas (diferencias, "hace 3 días"), evaluar `date-fns`.
 */

const ZONA = 'America/La_Paz'
const LOCALE = 'es-BO'

const fmtFecha = new Intl.DateTimeFormat(LOCALE, {
  timeZone: ZONA,
  day: '2-digit',
  month: '2-digit',
  year: 'numeric',
})

const fmtFechaHora = new Intl.DateTimeFormat(LOCALE, {
  timeZone: ZONA,
  day: '2-digit',
  month: '2-digit',
  year: 'numeric',
  hour: '2-digit',
  minute: '2-digit',
})

function aDate(valor: string | number | Date | null | undefined): Date | null {
  if (valor == null || valor === '') return null
  const d = valor instanceof Date ? valor : new Date(valor)
  return Number.isNaN(d.getTime()) ? null : d
}

/** "03/09/2026" en hora de Bolivia. */
export function formatearFecha(valor: string | number | Date | null | undefined): string {
  const d = aDate(valor)
  return d ? fmtFecha.format(d) : '—'
}

/** "03/09/2026, 14:30" en hora de Bolivia. */
export function formatearFechaHora(valor: string | number | Date | null | undefined): string {
  const d = aDate(valor)
  return d ? fmtFechaHora.format(d) : '—'
}

/** "YYYY-MM-DD" para enviar al backend (campos `DATE` sin hora). */
export function aFechaIso(valor: Date | null | undefined): string | null {
  if (!valor || Number.isNaN(valor.getTime())) return null
  const y = valor.getFullYear()
  const m = String(valor.getMonth() + 1).padStart(2, '0')
  const d = String(valor.getDate()).padStart(2, '0')
  return `${y}-${m}-${d}`
}
