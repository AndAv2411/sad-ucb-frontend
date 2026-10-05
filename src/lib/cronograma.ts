/**
 * El cronograma de la sub-fase 2.2 (2026-10-04): el encargo, el trabajo de campo y la reunión de cierre dibujados en
 * una misma línea de tiempo, para ver de un vistazo cómo encajan las fechas que se eligieron.
 *
 * Solo **muestra**: que el trabajo de campo caiga dentro del encargo, o que la reunión venga después, no se valida
 * (decisión del autor, 2026-09-22; ver `TiempoRecursoForm`). Si no encajan, se ve, y es el equipo el que decide.
 *
 * Todas las fechas son de calendario (medianoche local, como las del `DatePicker`) y los días cuentan inclusive: un
 * tramo del 01/03 al 01/03 dura un día y se dibuja con ese ancho.
 */

export interface PeriodoCronograma {
  clave: string
  etiqueta: string
  inicio: Date | null
  /** Ignorado en un hito. */
  fin?: Date | null
  /** Un solo día (la reunión de cierre): se dibuja como una marca y no como una barra. */
  hito?: boolean
}

export interface TramoUbicado {
  clave: string
  etiqueta: string
  hito: boolean
  inicio: Date
  fin: Date
  /** Dónde empieza, en % del ancho del cronograma. En un hito, dónde va la marca (el centro de su día). */
  izquierda: number
  /** Cuánto ocupa, en %. Cero en un hito. */
  ancho: number
}

export interface MarcaDeMes {
  posicion: number
  etiqueta: string
}

export interface Cronograma {
  desde: Date
  hasta: Date
  /** Solo los periodos que tienen sus fechas, en el orden en que llegaron. */
  tramos: TramoUbicado[]
  marcas: MarcaDeMes[]
}

const DIA = 86_400_000
const MESES = ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sep', 'oct', 'nov', 'dic']

/** Días de calendario de `a` a `b` (redondeado: un cambio de horario no corre un día). */
const diasEntre = (a: Date, b: Date) => Math.round((b.getTime() - a.getTime()) / DIA)

/** Un periodo se puede dibujar si tiene su fecha (el hito) o sus dos puntas en orden (la barra). */
export function periodoCompleto(p: PeriodoCronograma): boolean {
  if (!p.inicio) return false
  return p.hito === true || (!!p.fin && p.fin >= p.inicio)
}

/**
 * Las marcas de comienzo de mes entre `desde` y `hasta`, a lo sumo `maximo` (si hay más meses, se salta de a varios
 * para que las etiquetas no se encimen). Enero se rotula con el año, para saber en qué año se está.
 */
export function marcasDeMes(desde: Date, hasta: Date, totalDias: number, maximo = 8): MarcaDeMes[] {
  const meses: Date[] = []
  for (let m = new Date(desde.getFullYear(), desde.getMonth() + 1, 1); m <= hasta; m = new Date(m.getFullYear(), m.getMonth() + 1, 1)) {
    meses.push(m)
  }
  const paso = Math.max(1, Math.ceil(meses.length / maximo))
  return meses
    .filter((_, i) => i % paso === 0)
    .map((m) => ({
      posicion: (diasEntre(desde, m) / totalDias) * 100,
      etiqueta: m.getMonth() === 0 ? String(m.getFullYear()) : MESES[m.getMonth()]!,
    }))
}

/** Ubica los periodos que tienen fechas en una misma escala; `null` si no hay ninguno que dibujar. */
export function ubicarEnCronograma(periodos: readonly PeriodoCronograma[]): Cronograma | null {
  const completos = periodos
    .filter(periodoCompleto)
    .map((p) => ({ ...p, inicio: p.inicio!, fin: p.hito ? p.inicio! : p.fin! }))
  if (!completos.length) return null

  const desde = completos.reduce((min, p) => (p.inicio < min ? p.inicio : min), completos[0]!.inicio)
  const hasta = completos.reduce((max, p) => (p.fin > max ? p.fin : max), completos[0]!.fin)
  const totalDias = diasEntre(desde, hasta) + 1

  return {
    desde,
    hasta,
    tramos: completos.map((p) => ({
      clave: p.clave,
      etiqueta: p.etiqueta,
      hito: p.hito === true,
      inicio: p.inicio,
      fin: p.fin,
      izquierda: ((diasEntre(desde, p.inicio) + (p.hito ? 0.5 : 0)) / totalDias) * 100,
      ancho: p.hito ? 0 : ((diasEntre(p.inicio, p.fin) + 1) / totalDias) * 100,
    })),
    marcas: marcasDeMes(desde, hasta, totalDias),
  }
}
