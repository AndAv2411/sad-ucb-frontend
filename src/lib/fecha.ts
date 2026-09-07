/**
 * Formateo de fechas para la UI.
 *
 * El backend manda dos cosas distintas y hay que tratarlas distinto:
 *
 * - **Instantes** (`TIMESTAMPTZ`: `creadoEn`, `preparadoEn`, `subidoEn`…) en
 *   ISO 8601 con `Z` u offset. Se convierten a la zona de Bolivia.
 * - **Fechas de calendario** (`LocalDate`: `fechaInicio`, `fechaFin`…) como
 *   `"YYYY-MM-DD"`, sin hora ni zona. Estas NO se convierten: `new Date(...)`
 *   las interpreta como medianoche UTC y, al pasarlas a UTC-4, restaba un día
 *   ("2026-01-01" se mostraba como 31/12/2025).
 *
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

/** `LocalDate` del backend: "2026-01-01", sin hora ni zona. */
const SOLO_FECHA = /^(\d{4})-(\d{2})-(\d{2})$/

/** "03/09/2026". Los `LocalDate` se muestran tal cual, sin convertir de zona. */
export function formatearFecha(valor: string | number | Date | null | undefined): string {
  if (typeof valor === 'string') {
    const m = SOLO_FECHA.exec(valor)
    // Se arma la salida con los componentes del string en vez de pasar por
    // Date: así el resultado no depende de la zona del navegador.
    if (m) return `${m[3]}/${m[2]}/${m[1]}`
  }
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

/**
 * Inversa de `aFechaIso`: convierte el `"YYYY-MM-DD"` del backend en un `Date`
 * **local**, para sembrar un `DatePicker` al editar.
 *
 * No usa `new Date(texto)` a propósito: eso lo interpreta como medianoche UTC y
 * en UTC-4 devuelve el día anterior — el mismo bug que ya se corrigió al
 * mostrar fechas (ver el comentario de arriba). Construyéndolo con año, mes y
 * día se obtiene la fecha de calendario que el usuario espera ver.
 */
export function deFechaIso(valor: string | null | undefined): Date | null {
  const m = valor ? /^(\d{4})-(\d{2})-(\d{2})$/.exec(valor) : null
  if (!m) return null
  return new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3]))
}
