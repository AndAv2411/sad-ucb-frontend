/**
 * Los indicadores de los paneles y de las sub-fases (B3 del Dr. Mendoza, 2026-10-05): de los datos que ya llegan a cada
 * pantalla a las filas y series que dibuja `BarrasApiladas`. Lógica pura, sin Vue: se prueba sola.
 *
 * Una **serie** es una categoría con su color (`clase` pone `--color-serie`, o reusa los `tramo-*` de los estados de
 * fase); una **fila** es una barra, con cuánto aporta cada serie.
 */
import type { FaseIndice, FaseResumen } from '@/api/fases'
import type { Miembro } from '@/api/proyectos'
import type { Riesgo } from '@/api/riesgos'
import { ETIQUETA_ASERCION, type Asercion, type Procedimiento } from '@/api/programa'
import {
  esSocio,
  etiquetaEstadoFase,
  ETIQUETA_MANEJO_RIESGO,
  ETIQUETA_ROL_PROYECTO,
  puedeRevisarRol,
  type EstadoFase,
  type ManejoRiesgo,
  type NivelRiesgo,
} from '@/types/domain'
import { ETIQUETA_BANDA } from '@/lib/riesgo'
import { etiquetaPeriodo } from '@/lib/periodo'
import type { DashboardGerencial } from '@/api/dashboard'

export interface SerieGrafico {
  clave: string
  etiqueta: string
  /** La clase que da el color de la serie (`serie-ALTO`, `tramo-APROBADO`…). */
  clase: string
}

export interface FilaGrafico {
  clave: string
  etiqueta: string
  valores: Record<string, number>
  /** Un texto corto debajo de la etiqueta («en 3 proyectos»). */
  detalle?: string
}

export const totalDeFila = (f: FilaGrafico) => Object.values(f.valores).reduce((a, b) => a + b, 0)

// --- Estados de las sub-fases -------------------------------------------------------------------------------------

/** De lo más avanzado a lo que falta empezar, como el anillo de avance. */
const ORDEN_ESTADOS: (Exclude<EstadoFase, null> | 'POR_INICIAR')[] = [
  'APROBADO',
  'REVISADO',
  'PREPARADO',
  'OBSERVADO',
  'EN_PROCESO',
  'POR_INICIAR',
]
export const SERIES_ESTADO_FASE: SerieGrafico[] = ORDEN_ESTADOS.map((e) => ({
  clave: e,
  etiqueta: etiquetaEstadoFase(e === 'POR_INICIAR' ? null : e),
  clase: `tramo-${e}`,
}))

/** El avance de cada fase padre: una barra por fase, un tramo por estado de sus sub-fases. */
export function avancePorFasePadre(indice: readonly FaseIndice[]): FilaGrafico[] {
  return indice.map((g) => ({
    clave: String(g.fasePadre),
    etiqueta: `${g.fasePadre}. ${g.nombreFasePadre}`,
    valores: Object.fromEntries(
      ORDEN_ESTADOS.map((e) => [e, g.fases.filter((f) => (f.estado ?? 'POR_INICIAR') === e).length]),
    ),
  }))
}

// --- Firmas pendientes -------------------------------------------------------------------------------------------

export interface FirmasPendientes {
  /** Sin preparar (por iniciar, en proceso u observadas): las elabora cualquiera del equipo. */
  porElaborar: FaseResumen[]
  /** Preparadas: esperan la revisión de un gerente, un supervisor o el socio. */
  porRevisar: FaseResumen[]
  /** Revisadas: esperan la aprobación del socio. */
  porAprobar: FaseResumen[]
  /** Quién puede destrabar qué: solo los que tienen algo que firmar, con lo que más tienen primero. */
  personas: { usuarioId: number; nombre: string; rol: Miembro['rol']; revisar: number; aprobar: number }[]
}

/**
 * Las firmas que faltan, por paso y por persona (tres firmas: elaborado, revisado, aprobado). El socio también puede
 * revisar, así que una sub-fase preparada cuenta para cada revisor **y** para el socio: es lo que cada uno podría
 * firmar, no un reparto.
 */
export function firmasPendientes(fases: readonly FaseResumen[], miembros: readonly Miembro[]): FirmasPendientes {
  const porElaborar = fases.filter((f) => f.estado === null || f.estado === 'EN_PROCESO' || f.estado === 'OBSERVADO')
  const porRevisar = fases.filter((f) => f.estado === 'PREPARADO')
  const porAprobar = fases.filter((f) => f.estado === 'REVISADO')
  const personas = miembros
    .map((m) => ({
      usuarioId: m.usuarioId,
      nombre: m.nombre,
      rol: m.rol,
      revisar: puedeRevisarRol(m.rol) ? porRevisar.length : 0,
      aprobar: esSocio(m.rol) ? porAprobar.length : 0,
    }))
    .filter((p) => p.revisar + p.aprobar > 0)
    .sort((a, b) => b.revisar + b.aprobar - (a.revisar + a.aprobar) || a.nombre.localeCompare(b.nombre, 'es'))
  return { porElaborar, porRevisar, porAprobar, personas }
}

// --- Riesgos de 4.3 ----------------------------------------------------------------------------------------------

const NIVELES: NivelRiesgo[] = ['BAJO', 'MODERADO', 'ALTO']
export const SERIES_NIVEL: SerieGrafico[] = [
  ...NIVELES.map((n) => ({ clave: n, etiqueta: ETIQUETA_BANDA[n], clase: `serie-${n}` })),
  { clave: 'SIN_NIVEL', etiqueta: 'Sin calcular', clase: 'serie-SIN' },
]

export type NivelParaGrafico = 'inherente' | 'incorreccion'

/**
 * Los riesgos por ciclo, con un tramo por nivel. `inherente` sale de la puntuación (siempre está si hay impacto y
 * probabilidad); `incorreccion` es el riesgo de incorrección material, que necesita además el de control: el que
 * falta va como «Sin calcular». Lo sin ciclo, al final.
 */
export function riesgosPorCiclo(riesgos: readonly Riesgo[], nivel: NivelParaGrafico): FilaGrafico[] {
  const filas = new Map<string, FilaGrafico>()
  for (const r of riesgos) {
    const clave = r.cicloNombre ?? ''
    const fila = filas.get(clave) ?? { clave: clave || 'sin-ciclo', etiqueta: clave || 'Sin ciclo', valores: {} }
    const n = (nivel === 'inherente' ? r.riesgoInherente : r.riesgoIncorreccionMaterial) ?? 'SIN_NIVEL'
    fila.valores[n] = (fila.valores[n] ?? 0) + 1
    filas.set(clave, fila)
  }
  return [...filas.entries()]
    .sort(([a], [b]) => (a === '' ? 1 : b === '' ? -1 : a.localeCompare(b, 'es')))
    .map(([, f]) => f)
}

export const SERIE_UNICA: SerieGrafico = { clave: 'cantidad', etiqueta: 'Riesgos', clase: 'serie-UNICA' }

/** Cuántos riesgos por manejo (mitigar, aceptar…), en el orden del catálogo; los que no lo tienen, al final. */
export function riesgosPorManejo(riesgos: readonly Riesgo[]): FilaGrafico[] {
  const manejos = Object.keys(ETIQUETA_MANEJO_RIESGO) as ManejoRiesgo[]
  const filas: FilaGrafico[] = manejos.map((m) => ({
    clave: m,
    etiqueta: ETIQUETA_MANEJO_RIESGO[m],
    valores: { cantidad: riesgos.filter((r) => r.manejoRiesgo === m).length },
  }))
  const sinManejo = riesgos.filter((r) => !r.manejoRiesgo).length
  if (sinManejo) filas.push({ clave: 'sin', etiqueta: 'Sin definir', valores: { cantidad: sinManejo } })
  return filas.filter((f) => totalDeFila(f) > 0)
}

export const SERIES_PROCEDENCIA: SerieGrafico[] = [
  { clave: 'PROPIO', etiqueta: 'Del equipo', clase: 'serie-PROPIO' },
  { clave: 'IA', etiqueta: 'Sugeridos por la IA', clase: 'serie-IA' },
]

/** Una sola barra: cuántos escribió el equipo y cuántos entraron aceptando una sugerencia de la IA. */
export function porProcedencia(
  elementos: readonly { sugeridoPorIa: boolean }[],
  etiqueta: string,
): FilaGrafico[] {
  const ia = elementos.filter((e) => e.sugeridoPorIa).length
  return [{ clave: 'procedencia', etiqueta, valores: { PROPIO: elementos.length - ia, IA: ia } }]
}

// --- Programa de auditoría (5.3) ---------------------------------------------------------------------------------

export const SERIES_COBERTURA: SerieGrafico[] = [
  { clave: 'CUBIERTO', etiqueta: 'Con procedimiento', clase: 'serie-CUBIERTO' },
  { clave: 'SIN_CUBRIR', etiqueta: 'Sin procedimiento', clase: 'serie-SIN' },
]

/**
 * Qué riesgos de 4.3 ya tienen al menos un procedimiento que les responda (NIA 330), por ciclo del riesgo. Es lo que
 * le falta al programa, no un juicio sobre si alcanza.
 */
export function coberturaDeRiesgos(riesgos: readonly Riesgo[], procedimientos: readonly Procedimiento[]) {
  const cubiertos = new Set(procedimientos.map((p) => p.riesgoId).filter((id): id is number => id != null))
  const filas = new Map<string, FilaGrafico>()
  for (const r of riesgos) {
    const clave = r.cicloNombre ?? ''
    const fila = filas.get(clave) ?? { clave: clave || 'sin-ciclo', etiqueta: clave || 'Sin ciclo', valores: {} }
    const k = cubiertos.has(r.id) ? 'CUBIERTO' : 'SIN_CUBRIR'
    fila.valores[k] = (fila.valores[k] ?? 0) + 1
    filas.set(clave, fila)
  }
  const sinCubrir = riesgos.filter((r) => !cubiertos.has(r.id))
  return {
    filas: [...filas.entries()]
      .sort(([a], [b]) => (a === '' ? 1 : b === '' ? -1 : a.localeCompare(b, 'es')))
      .map(([, f]) => f),
    cubiertos: riesgos.length - sinCubrir.length,
    total: riesgos.length,
    sinCubrir,
  }
}

export const SERIE_PROCEDIMIENTOS: SerieGrafico = { clave: 'cantidad', etiqueta: 'Procedimientos', clase: 'serie-UNICA' }

/** Cuántos procedimientos prueban cada aserción (uno puede probar varias), en el orden del catálogo. */
export function procedimientosPorAsercion(procedimientos: readonly Procedimiento[]): FilaGrafico[] {
  return (Object.keys(ETIQUETA_ASERCION) as Asercion[])
    .map((a) => ({
      clave: a,
      etiqueta: ETIQUETA_ASERCION[a],
      valores: { cantidad: procedimientos.filter((p) => p.aserciones.includes(a)).length },
    }))
    .filter((f) => totalDeFila(f) > 0)
}

// --- Muestreo (4.2) ----------------------------------------------------------------------------------------------

export const SERIES_COBERTURA_MUESTRA: SerieGrafico[] = [
  { clave: 'ESPECIFICAS', etiqueta: 'Partidas específicas', clase: 'serie-ESPECIFICAS' },
  { clave: 'SORTEADOS', etiqueta: 'Sorteados', clase: 'serie-SORTEADOS' },
  { clave: 'RESTO', etiqueta: 'Fuera de la muestra', clase: 'serie-SIN' },
]

/** Lo que aporta a la muestra cada tipo de elemento: su importe y cuántos registros distintos. */
export interface AporteMuestra {
  especificas: { monto: number; registros: number }
  sorteados: { monto: number; registros: number }
}

/**
 * Qué parte de la población cubre la muestra, en monto y en registros, separando las partidas específicas (se
 * examinan enteras) de lo sorteado. Es el **diseño** de la muestra —cuánto se va a examinar—, no la evaluación de sus
 * resultados, que es ejecución y queda fuera del alcance. Una fila sale solo si se conoce el total de la población.
 */
export function coberturaDeLaMuestra(
  aporte: AporteMuestra,
  montoPoblacion: number | null,
  registrosPoblacion: number | null,
) {
  const fila = (clave: string, etiqueta: string, total: number | null, esp: number, sor: number): FilaGrafico | null =>
    total != null && total > 0
      ? { clave, etiqueta, valores: { ESPECIFICAS: esp, SORTEADOS: sor, RESTO: Math.max(0, total - esp - sor) } }
      : null
  const monto = fila('monto', 'Monto', montoPoblacion, aporte.especificas.monto, aporte.sorteados.monto)
  const registros = fila(
    'registros',
    'Registros',
    registrosPoblacion,
    aporte.especificas.registros,
    aporte.sorteados.registros,
  )
  const proporcion = (f: FilaGrafico | null) => {
    const total = f ? totalDeFila(f) : 0
    return f && total ? Math.min(1, ((f.valores.ESPECIFICAS ?? 0) + (f.valores.SORTEADOS ?? 0)) / total) : null
  }
  return { monto, registros, proporcionMonto: proporcion(monto), proporcionRegistros: proporcion(registros) }
}

// --- Panel gerencial ---------------------------------------------------------------------------------------------

/** Los estados del proyecto con los colores de los tramos que les corresponden (en revisión = preparado). */
export const SERIES_ESTADO_PROYECTO: SerieGrafico[] = [
  { clave: 'TERMINADO', etiqueta: 'Terminado', clase: 'tramo-APROBADO' },
  { clave: 'EN_REVISION', etiqueta: 'En revisión', clase: 'tramo-PREPARADO' },
  { clave: 'EN_PROCESO', etiqueta: 'En proceso', clase: 'tramo-EN_PROCESO' },
  { clave: 'POR_INICIAR', etiqueta: 'Por iniciar', clase: 'tramo-POR_INICIAR' },
]

export const SERIE_OBSERVACIONES: SerieGrafico = { clave: 'cantidad', etiqueta: 'Observaciones', clase: 'serie-OBSERVADO' }

/** Los tramos de la nota, con la aprobación en 60 (decisión del autor, 2026-10-05). */
export const SERIES_DESEMPENO: SerieGrafico[] = [
  { clave: 'REPROBADO', etiqueta: 'Reprobado (menos de 60)', clase: 'serie-REPROBADO' },
  { clave: 'REGULAR', etiqueta: 'Regular (60 a 70)', clase: 'serie-REGULAR' },
  { clave: 'BUENO', etiqueta: 'Bueno (71 a 85)', clase: 'serie-BUENO' },
  { clave: 'EXCELENTE', etiqueta: 'Excelente (86 a 100)', clase: 'serie-EXCELENTE' },
]

/** Una barra por tramo de nota: cuántas evaluaciones caen en cada uno. Sin nombres: solo conteos. */
export function desempenoPorTramo(datos: Gerencial): FilaGrafico[] {
  return SERIES_DESEMPENO.map((t) => ({
    clave: t.clave,
    etiqueta: t.etiqueta,
    valores: { [t.clave]: datos.desempeno.porTramo[t.clave as keyof Gerencial['desempeno']['porTramo']] ?? 0 },
  }))
}

/** Qué parte de las evaluaciones aprueba (60 o más); `null` sin evaluaciones. */
export function proporcionAprobada(datos: Gerencial): number | null {
  const { evaluaciones, porTramo } = datos.desempeno
  return evaluaciones ? (evaluaciones - porTramo.REPROBADO) / evaluaciones : null
}

type Gerencial = DashboardGerencial

/** «2026 · I semestre», como en el resto de la app; sin período, lo dice. */
export function etiquetaDePeriodo(periodo: string | null): string {
  return periodo ? etiquetaPeriodo(periodo) : 'Sin período'
}

/** Una barra por período, un tramo por estado del proyecto. */
export function proyectosPorPeriodo(datos: Gerencial): FilaGrafico[] {
  return datos.proyectosPorPeriodo.map((p) => ({
    clave: p.periodo ?? 'sin-periodo',
    etiqueta: etiquetaDePeriodo(p.periodo),
    valores: { ...p.porEstado } as Record<string, number>,
  }))
}

/** Una barra por sub-fase, un tramo por estado, en todos los proyectos. */
export function subFasesEnTodos(datos: Gerencial): FilaGrafico[] {
  return datos.subFases.map((s) => ({ clave: s.codigo, etiqueta: `${s.codigo} ${s.nombre}`, valores: { ...s.porEstado } }))
}

/** Las sub-fases con observaciones, de la más observada a la menos; las que no tienen ninguna, fuera. */
export function observacionesPorSubFase(datos: Gerencial): FilaGrafico[] {
  return datos.subFases
    .filter((s) => s.observaciones > 0)
    .sort((a, b) => b.observaciones - a.observaciones || a.codigo.localeCompare(b.codigo))
    .map((s) => ({
      clave: s.codigo,
      etiqueta: `${s.codigo} ${s.nombre}`,
      detalle: `en ${s.proyectosObservados} ${s.proyectosObservados === 1 ? 'proyecto' : 'proyectos'}`,
      valores: { cantidad: s.observaciones },
    }))
}

// --- Aporte de cada miembro y hallazgos (panel del proyecto, 2026-10-05) -----------------------------------------

/**
 * Cada rol aporta distinto (pedido del autor: tenerlo en cuenta): elabora cualquiera del equipo, revisan gerente,
 * supervisor y socio, aprueba el socio, y cualquiera registra hallazgos. Por eso no hay un puntaje único ni un orden de
 * mejor a peor: cada barra muestra qué tipo de aporte hizo cada uno, y los miembros van en el orden de los roles.
 */
export const SERIES_APORTE: SerieGrafico[] = [
  { clave: 'ELABORADAS', etiqueta: 'Elaboró', clase: 'serie-ELABORADAS' },
  { clave: 'REVISADAS', etiqueta: 'Revisó', clase: 'serie-REVISADAS' },
  { clave: 'APROBADAS', etiqueta: 'Aprobó', clase: 'serie-APROBADAS' },
  { clave: 'HALLAZGOS', etiqueta: 'Hallazgos registrados', clase: 'serie-HALLAZGOS' },
]

const ORDEN_ROLES: Miembro['rol'][] = ['SOCIO', 'GERENTE', 'SUPERVISOR', 'SENIOR', 'JUNIOR']

/** Lo que importa de una sub-fase para el aporte: quién puso cada firma vigente. */
export interface FirmasDeFase {
  preparadoPor: number | null
  revisadoPor: number | null
  aprobadoPor: number | null
}

/**
 * Las firmas **vigentes** de cada miembro (la última de cada tipo en cada sub-fase: si una se observó y se volvió a
 * preparar, cuenta quien la preparó la última vez) y los hallazgos que registró. Una fila por miembro, en el orden de
 * los roles y después por nombre; también los que todavía no aportaron, para que se vea.
 */
export function aportePorMiembro(
  fases: readonly FirmasDeFase[],
  miembros: readonly Miembro[],
  hallazgos: readonly { creadoPor: number }[],
): FilaGrafico[] {
  const contar = (id: number, campo: keyof FirmasDeFase) => fases.filter((f) => f[campo] === id).length
  return [...miembros]
    .sort((a, b) => ORDEN_ROLES.indexOf(a.rol) - ORDEN_ROLES.indexOf(b.rol) || a.nombre.localeCompare(b.nombre, 'es'))
    .map((m) => ({
      clave: String(m.usuarioId),
      etiqueta: m.nombre,
      detalle: ETIQUETA_ROL_PROYECTO[m.rol],
      valores: {
        ELABORADAS: contar(m.usuarioId, 'preparadoPor'),
        REVISADAS: contar(m.usuarioId, 'revisadoPor'),
        APROBADAS: contar(m.usuarioId, 'aprobadoPor'),
        HALLAZGOS: hallazgos.filter((h) => h.creadoPor === m.usuarioId).length,
      },
    }))
}

export const SERIES_ATRIBUTO: SerieGrafico[] = [
  { clave: 'ESCRITO', etiqueta: 'Escrito', clase: 'serie-CUBIERTO' },
  { clave: 'FALTA', etiqueta: 'Falta', clase: 'serie-SIN' },
]

const ATRIBUTOS_HALLAZGO = [
  ['condicion', 'Condición'],
  ['criterio', 'Criterio'],
  ['causa', 'Causa'],
  ['efecto', 'Efecto'],
  ['recomendacion', 'Recomendación'],
] as const

/** En cuántos hallazgos está escrito cada uno de sus cinco atributos: dice cuál suelen dejar sin completar. */
export function atributosDeHallazgos(
  hallazgos: readonly Record<(typeof ATRIBUTOS_HALLAZGO)[number][0], string | null>[],
): FilaGrafico[] {
  return ATRIBUTOS_HALLAZGO.map(([clave, etiqueta]) => {
    const escritos = hallazgos.filter((h) => (h[clave] ?? '').trim() !== '').length
    return { clave, etiqueta, valores: { ESCRITO: escritos, FALTA: hallazgos.length - escritos } }
  })
}
