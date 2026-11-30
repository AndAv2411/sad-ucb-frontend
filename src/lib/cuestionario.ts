import type {
  EstadoPregunta,
  OrdenCiclo,
  PreguntaCuestionario,
  RespuestaCuestionario,
  RespuestaGuardada,
  SeccionCuestionario,
} from '@/api/preguntasCuestionario'
import { claveConsulta } from '@/lib/consultasIa'
import { mensajeError } from '@/lib/errores'

/**
 * Las preguntas del cuestionario de la 3.1 (B4, backend V48): cuántas hay en cada estado y qué firma bloquean. La regla
 * de las firmas es del backend (`FirmasDelCuestionario`), que responde 409 «Firma bloqueada» si no se cumple; acá se
 * repite para deshabilitar el botón y decir por qué antes de que alguien lo intente.
 */

export interface ResumenPreguntas {
  total: number
  aprobadas: number
  rechazadas: number
  pendientes: number
}

export function resumirPreguntas(preguntas: readonly PreguntaCuestionario[]): ResumenPreguntas {
  const cuenta = (estado: EstadoPregunta) => preguntas.filter((p) => p.estado === estado).length
  return {
    total: preguntas.length,
    aprobadas: cuenta('APROBADA'),
    rechazadas: cuenta('RECHAZADA'),
    pendientes: cuenta('PENDIENTE'),
  }
}

const plural = (n: number, singular: string, varias: string) => `${n} ${n === 1 ? singular : varias}`

/** «3 aprobadas · 1 rechazada · 2 pendientes», sin los estados en cero; vacío sin preguntas. */
export function textoResumen(r: ResumenPreguntas): string {
  return [
    r.aprobadas ? plural(r.aprobadas, 'aprobada', 'aprobadas') : '',
    r.rechazadas ? plural(r.rechazadas, 'rechazada', 'rechazadas') : '',
    r.pendientes ? plural(r.pendientes, 'pendiente', 'pendientes') : '',
  ]
    .filter(Boolean)
    .join(' · ')
}

/** Por qué no se puede dar cada firma; `null` si se puede (en cuanto a las preguntas). */
export interface BloqueosDeFirma {
  preparar: string | null
  revisar: string | null
  aprobar: string | null
}

export const SIN_BLOQUEOS: BloqueosDeFirma = { preparar: null, revisar: null, aprobar: null }

/**
 * «Preparado» no se puede con preguntas rechazadas (hay que corregirlas antes de entregar); «Revisado» y «Aprobado» no
 * se pueden con pendientes o rechazadas. Las pendientes sí dejan preparar: son lo que el revisor revisa después.
 *
 * Con `respondidas` (los ids con respuesta en el llenado, V62), tampoco se revisa ni se aprueba con aprobadas sin
 * responder: después de «Revisado» ya no se podrían responder. Sin el llenado cargado, eso lo decide el servidor.
 */
export function bloqueosDeFirma(
  preguntas: readonly PreguntaCuestionario[],
  respondidas?: ReadonlySet<number>,
): BloqueosDeFirma {
  const r = resumirPreguntas(preguntas)
  const rechazadas = r.rechazadas
    ? `${plural(r.rechazadas, 'pregunta rechazada', 'preguntas rechazadas')} en el cuestionario`
    : null
  const sinResolver = r.pendientes + r.rechazadas
  const una = sinResolver === 1
  const pendientes = sinResolver
    ? `${una ? 'Queda' : 'Quedan'} ${plural(sinResolver, 'pregunta', 'preguntas')} del cuestionario sin aprobar`
    : null
  const sinResponder = respondidas
    ? preguntas.filter((p) => p.estado === 'APROBADA' && !respondidas.has(p.id)).length
    : 0
  const faltaResponder = sinResponder
    ? `${sinResponder === 1 ? 'Queda' : 'Quedan'} ${plural(sinResponder, 'pregunta aprobada', 'preguntas aprobadas')} sin responder en el llenado del cuestionario`
    : null
  const paraRevisar = [pendientes, faltaResponder].filter(Boolean).map((t) => `${t}.`).join(' ') || null
  return {
    preparar: rechazadas
      ? `Hay ${rechazadas}: ${r.rechazadas === 1 ? 'corrígela' : 'corrígelas'} antes de marcar la sub-fase como preparada.`
      : null,
    // A secas (pedido del autor, 2026-10-09): el botón deshabilitado ya dice que no se puede firmar.
    revisar: paraRevisar,
    aprobar: paraRevisar,
  }
}

/** Las preguntas de cada ciclo; las sin ciclo (V58), con la clave `null`. */
export function preguntasPorCiclo(
  preguntas: readonly PreguntaCuestionario[],
): Map<number | null, PreguntaCuestionario[]> {
  const porCiclo = new Map<number | null, PreguntaCuestionario[]>()
  for (const p of preguntas) {
    const lista = porCiclo.get(p.cicloId)
    if (lista) lista.push(p)
    else porCiclo.set(p.cicloId, [p])
  }
  return porCiclo
}

// --- Orden y secciones (V61, pedidos P3 y P4 de la presentación del 2026-10-13) ------------------------------------

/** Un grupo del cuestionario de un ciclo: las preguntas sin sección (`seccion: null`) o las de una sección. */
export interface GrupoCuestionario {
  seccion: SeccionCuestionario | null
  preguntas: { pregunta: PreguntaCuestionario; numero: number }[]
}

const porOrden = <T extends { orden: number; id: number }>(a: T, b: T) => a.orden - b.orden || a.id - b.id

/**
 * Un ciclo armado como se ve (V61): primero las preguntas sin sección y después cada sección en su orden, cada grupo
 * con sus preguntas en orden. El número es **corrido en todo el ciclo** y sale de acá, no se guarda: al mover, agregar
 * o quitar una pregunta, se recalcula solo. Una pregunta que apunta a una sección que ya no está cuenta como sin
 * sección. `filtro` (P7: solo las aprobadas) deja fuera preguntas sin dejar huecos en la numeración.
 */
export function armarCuestionario(
  preguntas: readonly PreguntaCuestionario[],
  secciones: readonly SeccionCuestionario[],
  filtro: (p: PreguntaCuestionario) => boolean = () => true,
): GrupoCuestionario[] {
  const ordenadas = [...secciones].sort(porOrden)
  const ids = new Set(ordenadas.map((s) => s.id))
  const grupos: GrupoCuestionario[] = [null, ...ordenadas].map((seccion) => ({ seccion, preguntas: [] }))
  const indice = new Map<number | null, number>(grupos.map((g, i) => [g.seccion?.id ?? null, i]))
  for (const p of [...preguntas].filter(filtro).sort(porOrden)) {
    const clave = p.seccionId != null && ids.has(p.seccionId) ? p.seccionId : null
    grupos[indice.get(clave)!]!.preguntas.push({ pregunta: p, numero: 0 })
  }
  let numero = 0
  for (const g of grupos) for (const item of g.preguntas) item.numero = ++numero
  return grupos
}

/** El orden de un ciclo, solo con ids: un grupo por sección, el primero el de sin sección (`seccionId: null`). */
export type Disposicion = { seccionId: number | null; preguntas: number[] }[]

export function disposicionDe(grupos: readonly GrupoCuestionario[]): Disposicion {
  return grupos.map((g) => ({ seccionId: g.seccion?.id ?? null, preguntas: g.preguntas.map((i) => i.pregunta.id) }))
}

const copiar = (d: Disposicion): Disposicion => d.map((g) => ({ seccionId: g.seccionId, preguntas: [...g.preguntas] }))

/** Dónde está una pregunta: el grupo y su lugar en él; `null` si no está. */
function ubicar(d: Disposicion, preguntaId: number): [number, number] | null {
  for (let g = 0; g < d.length; g++) {
    const i = d[g]!.preguntas.indexOf(preguntaId)
    if (i >= 0) return [g, i]
  }
  return null
}

/**
 * Lleva una pregunta a una sección (`null`: sin sección) en el lugar `indice` de ese grupo, contado **sin** la pregunta
 * que se mueve (lo que da arrastrar y soltar). Un índice fuera de rango la deja al final.
 */
export function moverPregunta(d: Disposicion, preguntaId: number, seccionId: number | null, indice: number): Disposicion {
  const nueva = copiar(d)
  const origen = ubicar(nueva, preguntaId)
  const destino = nueva.find((g) => g.seccionId === seccionId)
  if (!origen || !destino) return nueva
  nueva[origen[0]]!.preguntas.splice(origen[1], 1)
  destino.preguntas.splice(Math.max(0, Math.min(indice, destino.preguntas.length)), 0, preguntaId)
  return nueva
}

/**
 * Un lugar hacia arriba o hacia abajo, como con el teclado: dentro de su grupo, o al pasar el borde, al final del grupo
 * anterior o al principio del siguiente. `null` si ya está en el extremo del ciclo.
 */
export function moverUnPaso(d: Disposicion, preguntaId: number, paso: -1 | 1): Disposicion | null {
  const lugar = ubicar(d, preguntaId)
  if (!lugar) return null
  const [g, i] = lugar
  const grupo = d[g]!
  if (i + paso >= 0 && i + paso < grupo.preguntas.length) return moverPregunta(d, preguntaId, grupo.seccionId, i + paso)
  const vecino = d[g + paso]
  if (!vecino) return null
  return moverPregunta(d, preguntaId, vecino.seccionId, paso === -1 ? vecino.preguntas.length : 0)
}

/** Una sección un lugar arriba o abajo entre las secciones; el grupo de sin sección queda siempre primero. */
export function moverSeccion(d: Disposicion, seccionId: number, paso: -1 | 1): Disposicion | null {
  const i = d.findIndex((g) => g.seccionId === seccionId)
  const j = i + paso
  if (i <= 0 || j <= 0 || j >= d.length) return null
  const nueva = copiar(d)
  ;[nueva[i], nueva[j]] = [nueva[j]!, nueva[i]!]
  return nueva
}

/** El pedido para `PUT …/preguntas-cuestionario/orden`: las secciones en orden y todas las preguntas en orden. */
export function pedidoDeOrden(cicloId: number | null, d: Disposicion): OrdenCiclo {
  return {
    cicloId,
    secciones: d.flatMap((g) => (g.seccionId == null ? [] : [g.seccionId])),
    preguntas: d.flatMap((g) => g.preguntas.map((id) => ({ id, seccionId: g.seccionId }))),
  }
}

/**
 * Lo que el servidor va a guardar, aplicado a la lista en memoria (para mostrarlo antes de que responda): cada pregunta
 * del ciclo con su sección y su orden nuevos, y cada sección con su orden nuevo. Lo demás no cambia.
 */
export function aplicarOrden(
  preguntas: readonly PreguntaCuestionario[],
  secciones: readonly SeccionCuestionario[],
  pedido: OrdenCiclo,
): { preguntas: PreguntaCuestionario[]; secciones: SeccionCuestionario[] } {
  const lugar = new Map(pedido.preguntas.map((p, i) => [p.id, { orden: i + 1, seccionId: p.seccionId }]))
  const ordenSeccion = new Map(pedido.secciones.map((id, i) => [id, i + 1]))
  return {
    preguntas: preguntas.map((p) => {
      const nuevo = lugar.get(p.id)
      return nuevo ? { ...p, ...nuevo } : p
    }),
    secciones: secciones.map((s) => {
      const orden = ordenSeccion.get(s.id)
      return orden ? { ...s, orden } : s
    }),
  }
}

// --- Llenado (V62, P7) -------------------------------------------------------------------------------------------

/** Las tres respuestas, en el orden en que se muestran y con su texto. */
export const OPCIONES_RESPUESTA: { valor: RespuestaCuestionario; etiqueta: string }[] = [
  { valor: 'SI', etiqueta: 'Sí' },
  { valor: 'NO', etiqueta: 'No' },
  { valor: 'NO_APLICA', etiqueta: 'No aplica' },
]

export const esAprobada = (p: PreguntaCuestionario) => p.estado === 'APROBADA'

/**
 * Dónde se llena: cada ciclo con al menos una pregunta aprobada, en el orden en que llegan (el de la 3.1), y al final
 * las sin ciclo si tienen alguna. Los que no tienen aprobadas no aparecen: no hay nada que responder.
 */
export function destinosDelLlenado(
  preguntas: readonly PreguntaCuestionario[],
  ciclos: readonly { id: number; nombre: string }[],
): { cicloId: number | null; nombre: string }[] {
  const conAprobadas = new Set(preguntas.filter(esAprobada).map((p) => p.cicloId))
  const destinos: { cicloId: number | null; nombre: string }[] = ciclos
    .filter((c) => conAprobadas.has(c.id))
    .map((c) => ({ cicloId: c.id, nombre: c.nombre }))
  if (conAprobadas.has(null)) destinos.push({ cicloId: null, nombre: 'Sin ciclo' })
  return destinos
}

/** Cuántas de las preguntas de los grupos tienen respuesta. */
export function avanceDelLlenado(grupos: readonly GrupoCuestionario[], respuestas: readonly RespuestaGuardada[]) {
  const respondidas = new Set(respuestas.filter((r) => r.respuesta != null).map((r) => r.preguntaId))
  const ids = grupos.flatMap((g) => g.preguntas.map((i) => i.pregunta.id))
  return { respondidas: ids.filter((id) => respondidas.has(id)).length, total: ids.length }
}

/** «3 de 5 respondidas», o «Las 5 respondidas» cuando están todas. */
export function textoAvance({ respondidas, total }: { respondidas: number; total: number }): string {
  if (total > 0 && respondidas === total) return total === 1 ? 'La pregunta está respondida' : `Las ${total} respondidas`
  return `${respondidas} de ${total} ${total === 1 ? 'respondida' : 'respondidas'}`
}

/**
 * La clave de la consulta de preguntas sugeridas por la IA (V74) en `lib/consultasIa`: una por ciclo, y otra para las
 * sin ciclo, porque cada ciclo pide sus propias preguntas.
 */
export function clavePreguntasIa(faseId: number, cicloId: number | null): string {
  return `${prefijoPreguntasIa(faseId)}${cicloId ?? 'sin-ciclo'}`
}

/**
 * El comienzo de las claves de todos los ciclos de una 3.1. El backend admite una sola consulta de preguntas a la vez
 * por sub-fase (`ConsultasIaEnCurso`): con este prefijo, los demás ciclos saben que tienen que esperar.
 */
export function prefijoPreguntasIa(faseId: number): string {
  return `${claveConsulta('preguntas', faseId)}:`
}

/**
 * El error al agregar una pregunta sugerida, en palabras de este diálogo (no tiene «Editar y aceptar»): una sección
 * elegida en «Agregar a» que otro borró, o un ciclo que ya no está.
 */
export function mensajeAlAgregarSugerencia(error: unknown): string {
  const mensaje = mensajeError(error)
  if (mensaje.startsWith('seccionId:')) {
    return 'La sección elegida ya no existe en este ciclo. Elige otra en «Agregar a» y vuelve a agregarla.'
  }
  if (mensaje.startsWith('cicloId:')) {
    return 'Este ciclo ya no existe en el proyecto. Cierra el diálogo y vuelve a cargar la 3.1.'
  }
  return mensaje
}
