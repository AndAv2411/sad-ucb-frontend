import type { EstadoPregunta, PreguntaCuestionario } from '@/api/preguntasCuestionario'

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
 */
export function bloqueosDeFirma(preguntas: readonly PreguntaCuestionario[]): BloqueosDeFirma {
  const r = resumirPreguntas(preguntas)
  const rechazadas = r.rechazadas
    ? `${plural(r.rechazadas, 'pregunta rechazada', 'preguntas rechazadas')} en el cuestionario`
    : null
  const sinResolver = r.pendientes + r.rechazadas
  const una = sinResolver === 1
  const pendientes = sinResolver
    ? `${una ? 'Queda' : 'Quedan'} ${plural(sinResolver, 'pregunta', 'preguntas')} del cuestionario sin aprobar`
    : null
  return {
    preparar: rechazadas
      ? `Hay ${rechazadas}: ${r.rechazadas === 1 ? 'corrígela' : 'corrígelas'} antes de marcar la sub-fase como preparada.`
      : null,
    revisar: pendientes
      ? `${pendientes}: ${una ? 'resuélvela' : 'resuélvelas'} antes de marcar la sub-fase como revisada.`
      : null,
    aprobar: pendientes ? `${pendientes}: no se puede aprobar la sub-fase.` : null,
  }
}

/** Cuántas preguntas tiene cada ciclo: lo usa la confirmación de borrar un ciclo, que también las borra. */
export function preguntasPorCiclo(preguntas: readonly PreguntaCuestionario[]): Map<number, PreguntaCuestionario[]> {
  const porCiclo = new Map<number, PreguntaCuestionario[]>()
  for (const p of preguntas) {
    const lista = porCiclo.get(p.cicloId)
    if (lista) lista.push(p)
    else porCiclo.set(p.cicloId, [p])
  }
  return porCiclo
}
