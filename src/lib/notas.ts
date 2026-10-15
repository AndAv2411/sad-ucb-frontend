import type { Nota, NotaEvento } from '@/api/notas'
import { deFechaIso, formatearFecha } from '@/lib/fecha'

/**
 * Notas y tareas por sub-fase (B5, backend V49): cómo se dice la fecha límite y quién le escribió a quién.
 */

export type EstadoVencimiento = 'vencida' | 'hoy' | 'pronto' | 'en-plazo'

/** Desde cuántos días antes una fecha límite se marca como cercana. */
export const DIAS_PRONTO = 3

const MS_DIA = 24 * 60 * 60 * 1000

/**
 * La fecha límite en palabras y su estado, comparada con `hoy` (medianoche local). `null` sin fecha, o si la nota ya está
 * lista: una tarea terminada no vence.
 */
export function vencimiento(
  nota: Pick<Nota, 'fechaLimite' | 'lista'>,
  hoy: Date,
): { estado: EstadoVencimiento; texto: string } | null {
  const fecha = deFechaIso(nota.fechaLimite)
  if (!fecha || nota.lista) return null
  const dias = Math.round((fecha.getTime() - hoy.getTime()) / MS_DIA)
  if (dias < 0) return { estado: 'vencida', texto: `Venció el ${formatearFecha(nota.fechaLimite)}` }
  if (dias === 0) return { estado: 'hoy', texto: 'Vence hoy' }
  if (dias === 1) return { estado: 'pronto', texto: 'Vence mañana' }
  if (dias <= DIAS_PRONTO) return { estado: 'pronto', texto: `Vence en ${dias} días` }
  return { estado: 'en-plazo', texto: `Vence el ${formatearFecha(nota.fechaLimite)}` }
}

/** «Nota personal», «De Ana, para ti» o «De ti, para Bruno»: quién le escribió a quién, desde quien mira. */
export function deQuienParaQuien(nota: Pick<Nota, 'autorNombre' | 'destinatarioNombre' | 'escritaPorMi' | 'paraMi'>): string {
  if (nota.escritaPorMi && nota.paraMi) return 'Nota personal'
  if (nota.paraMi) return `De ${nota.autorNombre}, para ti`
  return `De ti, para ${nota.destinatarioNombre}`
}

/**
 * Pendientes y listas. Las pendientes, como en «Mis tareas»: primero las que vencen antes y después las que no tienen
 * fecha, en el orden en que llegan (de la más nueva a la más vieja). Las listas, en el orden en que llegan.
 */
export function separarNotas(notas: readonly Nota[]): { abiertas: Nota[]; listas: Nota[] } {
  const abiertas = notas
    .map((n, i) => ({ n, i }))
    .filter(({ n }) => !n.lista)
    .sort((a, b) => {
      const fa = a.n.fechaLimite ?? '9999-12-31'
      const fb = b.n.fechaLimite ?? '9999-12-31'
      return fa === fb ? a.i - b.i : fa < fb ? -1 : 1
    })
    .map(({ n }) => n)
  return { abiertas, listas: notas.filter((n) => n.lista) }
}

/** Cuántas abiertas tiene que hacer quien mira: el número del botón de notas. */
export function pendientesParaMi(notas: readonly Nota[]): number {
  return notas.filter((n) => n.paraMi && !n.lista).length
}

/** Cuántas tareas pendientes y cuántas vencidas: lo que dice la etiqueta de un proyecto o una sub-fase. */
export interface ConteoTareas {
  total: number
  vencidas: number
}

/**
 * Las tareas de «Mis tareas» agrupadas por proyecto o por sub-fase (2026-10-06, pedido del autor: que se vea desde
 * `/proyectos` y desde el proyecto que hay notas pendientes). Solo cuentan las que me toca hacer: «Mis tareas» ya
 * trae únicamente las abiertas que recibí.
 */
export function contarTareasPor(
  tareas: readonly Nota[],
  clave: 'proyectoId' | 'faseId',
  hoy: Date,
): Map<number, ConteoTareas> {
  const conteo = new Map<number, ConteoTareas>()
  for (const t of tareas) {
    const id = t[clave]
    if (id == null) continue
    const actual = conteo.get(id) ?? { total: 0, vencidas: 0 }
    actual.total++
    if (vencimiento(t, hoy)?.estado === 'vencida') actual.vencidas++
    conteo.set(id, actual)
  }
  return conteo
}

/** «1 pendiente», «3 pendientes · 1 vencido» (pedido de los docentes, 2026-10-13: «pendientes», no «tareas»). */
export function textoConteoTareas(c: ConteoTareas): string {
  const base = c.total === 1 ? '1 pendiente' : `${c.total} pendientes`
  if (!c.vencidas) return base
  return `${base} · ${c.vencidas === 1 ? '1 vencido' : `${c.vencidas} vencidos`}`
}

/**
 * Una vuelta de la tarea en palabras (V51): «Devuelta por Ana el 06/10/2026», «Devuelta por Ana y pasada de Bruno a
 * Carla el …», «Reasignada por Ana de Bruno a Carla el …». El motivo va aparte.
 */
export function textoEvento(e: Pick<NotaEvento, 'tipo' | 'deNombre' | 'aNombre' | 'actorNombre' | 'creadoEn'>): string {
  const cuando = formatearFecha(e.creadoEn)
  if (e.tipo === 'DEVUELTA') {
    return e.deNombre === e.aNombre
      ? `Devuelta por ${e.actorNombre} el ${cuando}`
      : `Devuelta por ${e.actorNombre} y pasada de ${e.deNombre} a ${e.aNombre} el ${cuando}`
  }
  return `Reasignada por ${e.actorNombre} de ${e.deNombre} a ${e.aNombre} el ${cuando}`
}

/**
 * La devolución que todavía vale: la última vuelta, si fue una devolución y la tarea sigue pendiente. Su motivo se
 * muestra resaltado, para que quien la tiene sepa qué corregir.
 */
export function devolucionVigente(nota: Pick<Nota, 'historial' | 'lista'>): NotaEvento | null {
  const ultima = nota.historial[nota.historial.length - 1]
  return !nota.lista && ultima?.tipo === 'DEVUELTA' ? ultima : null
}

