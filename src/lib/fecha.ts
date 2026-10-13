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

/** Dos dígitos: 3 → "03". */
const dos = (n: number) => String(n).padStart(2, '0')

/**
 * "03/09/2026". Los `LocalDate` se muestran tal cual, sin convertir de zona.
 *
 * Un `Date` también es una **fecha de calendario**: en este sistema todos son
 * medianoche local (los que entrega un `DatePicker`, `hoy()`, el piso y el
 * techo de las fechas), así que se muestran con sus componentes locales.
 * Pasarlos por la zona de Bolivia, como a un instante, restaba un día en
 * cualquier navegador al este de La Paz: con el reloj en UTC, el piso
 * `new Date(2000, 0, 1)` salía como «31/12/1999» (falló así en la integración
 * continua el 2026-10-02, que corre en UTC). Los instantes llegan como texto
 * ISO del backend y esos sí se convierten.
 */
export function formatearFecha(valor: string | number | Date | null | undefined): string {
  if (typeof valor === 'string') {
    const m = SOLO_FECHA.exec(valor)
    // Se arma la salida con los componentes del string en vez de pasar por
    // Date: así el resultado no depende de la zona del navegador.
    if (m) return `${m[3]}/${m[2]}/${m[1]}`
  }
  if (valor instanceof Date) {
    return Number.isNaN(valor.getTime())
      ? '—'
      : `${dos(valor.getDate())}/${dos(valor.getMonth() + 1)}/${valor.getFullYear()}`
  }
  const d = aDate(valor)
  return d ? fmtFecha.format(d) : '—'
}

/** "03/09/2026, 14:30" en hora de Bolivia. */
export function formatearFechaHora(valor: string | number | Date | null | undefined): string {
  const d = aDate(valor)
  return d ? fmtFechaHora.format(d) : '—'
}

const fmtHora = new Intl.DateTimeFormat(LOCALE, { timeZone: ZONA, hour: '2-digit', minute: '2-digit' })

/**
 * Solo la hora, "02:30 p. m.", en hora de Bolivia: para mostrar fecha y hora en dos renglones donde el ancho no
 * alcanza para uno (las firmas de la sub-fase, 2026-10-02). La fecha va con `formatearFecha`.
 */
export function formatearHora(valor: string | number | Date | null | undefined): string {
  const d = aDate(valor)
  return d ? fmtHora.format(d) : '—'
}

// --- Bitácora del proyecto (V59): días y «hace cuánto», siempre en el calendario de Bolivia ------------------------

/** Bolivia no cambia de hora: UTC-4 todo el año. */
const OFFSET_BOLIVIA = '-04:00'
const fmtDiaIso = new Intl.DateTimeFormat('en-CA', { timeZone: ZONA, year: 'numeric', month: '2-digit', day: '2-digit' })
const fmtDiaLargo = new Intl.DateTimeFormat(LOCALE, { timeZone: ZONA, day: 'numeric', month: 'long' })
const fmtDiaLargoConAnio = new Intl.DateTimeFormat(LOCALE, { timeZone: ZONA, day: 'numeric', month: 'long', year: 'numeric' })
const fmtDiaCorto = new Intl.DateTimeFormat(LOCALE, { timeZone: ZONA, day: 'numeric', month: 'short' })
const UN_DIA = 24 * 60 * 60 * 1000

/**
 * El día de calendario en Bolivia de un instante, "YYYY-MM-DD": para agrupar por día sin depender de la zona del
 * navegador (ni de la de la integración continua, que corre en UTC).
 */
export function diaEnBolivia(valor: string | number | Date | null | undefined): string | null {
  const d = aDate(valor)
  return d ? fmtDiaIso.format(d) : null
}

/** «Hoy», «Ayer» o «8 de octubre» (con el año si no es el de `ahora`), en el calendario de Bolivia. */
export function nombreDelDia(valor: string | number | Date | null | undefined, ahora: Date = new Date()): string {
  const d = aDate(valor)
  if (!d) return '—'
  const dia = fmtDiaIso.format(d)
  if (dia === fmtDiaIso.format(ahora)) return 'Hoy'
  if (dia === fmtDiaIso.format(new Date(ahora.getTime() - UN_DIA))) return 'Ayer'
  return dia.slice(0, 4) === fmtDiaIso.format(ahora).slice(0, 4) ? fmtDiaLargo.format(d) : fmtDiaLargoConAnio.format(d)
}

/**
 * Cuánto hace, para una lista de actividad: «hace un momento», «hace 5 min», «hace 3 h» (si fue hoy), «ayer», «8 oct.»
 * (este año) o «08/10/2025». La fecha y hora exactas van aparte, en `formatearFechaHora`.
 */
export function haceCuanto(valor: string | number | Date | null | undefined, ahora: Date = new Date()): string {
  const d = aDate(valor)
  if (!d) return '—'
  const minutos = Math.floor((ahora.getTime() - d.getTime()) / 60_000)
  if (minutos < 1) return 'hace un momento'
  if (minutos < 60) return `hace ${minutos} min`
  const dia = fmtDiaIso.format(d)
  if (dia === fmtDiaIso.format(ahora)) return `hace ${Math.floor(minutos / 60)} h`
  if (dia === fmtDiaIso.format(new Date(ahora.getTime() - UN_DIA))) return 'ayer'
  return dia.slice(0, 4) === fmtDiaIso.format(ahora).slice(0, 4) ? fmtDiaCorto.format(d) : fmtFecha.format(d)
}

/**
 * El comienzo y el final de un día elegido en un `DatePicker`, como instantes de Bolivia para filtrar en el backend:
 * «desde el 8» es desde las 00:00 del 8 en La Paz, y «hasta el 8» incluye todo el 8.
 */
export function inicioDelDiaEnBolivia(fecha: Date | null | undefined): string | null {
  const dia = aFechaIso(fecha)
  return dia ? `${dia}T00:00:00${OFFSET_BOLIVIA}` : null
}

export function finDelDiaEnBolivia(fecha: Date | null | undefined): string | null {
  const dia = aFechaIso(fecha)
  return dia ? `${dia}T23:59:59.999${OFFSET_BOLIVIA}` : null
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
  const m = valor ? SOLO_FECHA.exec(valor) : null
  if (!m) return null
  return new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3]))
}

/** Hoy a medianoche local: como los `Date` que entrega un `DatePicker`. */
export function hoy(): Date {
  const ahora = new Date()
  return new Date(ahora.getFullYear(), ahora.getMonth(), ahora.getDate())
}

/**
 * El mínimo para la fecha de inicio de un encargo: hoy, porque lo que se planifica empieza de hoy en adelante
 * (pedido del autor, 2026-10-01). Pero una fecha anterior **que ya estaba fijada** —guardada antes, o traída del
 * proyecto— se puede conservar: si no, un encargo que empezó la semana pasada no se podría volver a guardar.
 */
export function minimoParaInicio(...yaFijadas: (Date | null | undefined)[]): Date {
  return [hoy(), ...yaFijadas].reduce<Date>((min, d) => (d && d < min ? d : min), hoy())
}

/**
 * La fecha límite de una nota va de hoy en adelante (pedido del autor, 2026-10-13), salvo la que ya tenía: una nota
 * vencida se sigue pudiendo editar sin tocarle la fecha. La misma regla que `FechasRazonables.validarDesdeHoy` del
 * backend. `null` si está bien o no hay fecha.
 */
export function errorFechaLimiteAnterior(
  valor: Date | null | undefined,
  yaFijada: Date | null | undefined = null,
  hoyDia: Date = hoy(),
): string | null {
  if (!valor) return null
  if (yaFijada && valor.getTime() === yaFijada.getTime()) return null
  return valor < hoyDia ? 'La fecha límite no puede ser anterior a hoy.' : null
}

/** El mensaje si `valor` cae antes de `minimo`; `null` si está bien (o si no hay fecha). */
export function errorInicioAnterior(valor: Date | null | undefined, minimo: Date): string | null {
  if (!valor || valor >= minimo) return null
  return minimo < hoy()
    ? `La fecha de inicio no puede ser anterior al ${formatearFecha(minimo)}`
    : 'La fecha de inicio no puede ser anterior a hoy'
}

/*
 * Techo y piso de las fechas de un encargo (pedido del autor, 2026-10-01): antes se podía crear un proyecto del año
 * 0001 o que terminaba en 9999. Los mismos números que `FechasRazonables` del backend; si se cambian, en los dos.
 */
export const PISO_FECHAS = new Date(2000, 0, 1)
export const ANIOS_HACIA_ADELANTE = 10
export const DURACION_MAXIMA_ANIOS = 5

/** La misma fecha `n` años después (o antes, con `n` negativo). */
export function sumarAnios(fecha: Date, n: number): Date {
  return new Date(fecha.getFullYear() + n, fecha.getMonth(), fecha.getDate())
}

/** La fecha más lejana que se acepta: diez años desde hoy. */
export function techoFechas(): Date {
  return sumarAnios(hoy(), ANIOS_HACIA_ADELANTE)
}

/** El mensaje si `valor` cae fuera de [piso, techo]; `null` si está bien o no hay fecha. */
export function errorFechaFueraDeRango(valor: Date | null | undefined): string | null {
  if (!valor) return null
  if (valor < PISO_FECHAS) return `No puede ser anterior al ${formatearFecha(PISO_FECHAS)}`
  const techo = techoFechas()
  if (valor > techo) return `No puede ser posterior al ${formatearFecha(techo)}`
  return null
}

/** El mensaje si el rango dura más que el máximo; `null` si está bien o falta una punta. */
export function errorDuracion(
  inicio: Date | null | undefined,
  fin: Date | null | undefined,
): string | null {
  if (!inicio || !fin) return null
  return fin > sumarAnios(inicio, DURACION_MAXIMA_ANIOS)
    ? `No puede durar más de ${DURACION_MAXIMA_ANIOS} años`
    : null
}

/** La más temprana / la más tardía de las fechas dadas, ignorando las vacías. */
export function laMasTardia(...fechas: (Date | null | undefined)[]): Date | undefined {
  return fechas.reduce<Date | undefined>((max, d) => (d && (!max || d > max) ? d : max), undefined)
}
export function laMasTemprana(...fechas: (Date | null | undefined)[]): Date | undefined {
  return fechas.reduce<Date | undefined>((min, d) => (d && (!min || d < min) ? d : min), undefined)
}

/**
 * Los topes de calendario de un rango de fechas: cada punta limitada por la otra, por el piso y el techo, y por la
 * duración máxima. `minimoInicio` permite un mínimo propio para el inicio (hoy, en un encargo nuevo).
 */
export function topesDeRango(
  inicio: Date | null | undefined,
  fin: Date | null | undefined,
  minimoInicio: Date = PISO_FECHAS,
) {
  return {
    inicioMin: laMasTardia(minimoInicio, fin ? sumarAnios(fin, -DURACION_MAXIMA_ANIOS) : null),
    inicioMax: laMasTemprana(fin, techoFechas()),
    finMin: laMasTardia(inicio, PISO_FECHAS),
    finMax: laMasTemprana(techoFechas(), inicio ? sumarAnios(inicio, DURACION_MAXIMA_ANIOS) : null),
  }
}

/**
 * Cuánto dura un encargo, contando los dos días (2026-10-04, el resumen de «Nuevo proyecto»): del 01/03 al 30/11 son
 * «9 meses»; lo que sobra de un mes se dice en días, y un encargo de menos de un mes, solo en días. `null` si falta una
 * fecha o el fin es anterior al inicio.
 */
export function duracionEntre(inicio: Date | null | undefined, fin: Date | null | undefined): string | null {
  if (!inicio || !fin || fin < inicio) return null
  const finInclusivo = new Date(fin.getFullYear(), fin.getMonth(), fin.getDate() + 1)
  let meses = (finInclusivo.getFullYear() - inicio.getFullYear()) * 12 + finInclusivo.getMonth() - inicio.getMonth()
  if (finInclusivo.getDate() < inicio.getDate()) meses--
  const desde = new Date(inicio.getFullYear(), inicio.getMonth() + meses, inicio.getDate())
  const dias = Math.round((finInclusivo.getTime() - desde.getTime()) / 86_400_000)
  const enDias = (n: number) => `${n} ${n === 1 ? 'día' : 'días'}`
  if (meses < 1) return enDias(dias)
  const anios = Math.floor(meses / 12)
  const resto = meses % 12
  const partes = [
    anios ? `${anios} ${anios === 1 ? 'año' : 'años'}` : '',
    resto ? `${resto} ${resto === 1 ? 'mes' : 'meses'}` : '',
    dias ? enDias(dias) : '',
  ].filter(Boolean)
  return partes.length > 1 ? `${partes.slice(0, -1).join(', ')} y ${partes[partes.length - 1]}` : partes[0]!
}
