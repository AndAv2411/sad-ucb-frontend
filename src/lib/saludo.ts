/**
 * El saludo del panel (2026-10-02): «Buenas tardes, Ana · viernes, 2 de octubre».
 *
 * La hora y el día se toman **en Bolivia**, igual que el resto de las fechas de la interfaz (`lib/fecha`): con la hora
 * del navegador, alguien de viaje vería «Buenos días» a la tarde de La Paz.
 */

const ZONA = 'America/La_Paz'
const LOCALE = 'es-BO'

const fmtHora = new Intl.DateTimeFormat(LOCALE, { timeZone: ZONA, hour: 'numeric', hourCycle: 'h23' })
const fmtFechaLarga = new Intl.DateTimeFormat(LOCALE, {
  timeZone: ZONA,
  weekday: 'long',
  day: 'numeric',
  month: 'long',
})

/** La hora (0–23) en Bolivia. */
function horaEnBolivia(fecha: Date): number {
  const hora = fmtHora.formatToParts(fecha).find((p) => p.type === 'hour')
  return hora ? Number(hora.value) % 24 : fecha.getHours()
}

/** «Buenos días» de 5 a 12, «Buenas tardes» hasta las 19 y «Buenas noches» el resto. */
export function saludoSegunHora(fecha: Date = new Date()): string {
  const h = horaEnBolivia(fecha)
  if (h >= 5 && h < 12) return 'Buenos días'
  if (h >= 12 && h < 19) return 'Buenas tardes'
  return 'Buenas noches'
}

/** «Ana» de «Ana María Pérez»: el saludo va con el primer nombre. */
export function primerNombre(nombre: string | null | undefined): string {
  return (nombre ?? '').trim().split(/\s+/)[0] ?? ''
}

/** «viernes, 2 de octubre». */
export function fechaLarga(fecha: Date = new Date()): string {
  return fmtFechaLarga.format(fecha)
}

/** El subtítulo del panel entero. Sin nombre (sesión a medio cargar), solo el saludo y la fecha. */
export function saludoDelPanel(nombre: string | null | undefined, fecha: Date = new Date()): string {
  const quien = primerNombre(nombre)
  return `${saludoSegunHora(fecha)}${quien ? `, ${quien}` : ''} · ${fechaLarga(fecha)}`
}
