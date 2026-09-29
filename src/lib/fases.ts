import type { ContextoEvidencia, EstadoFase } from '@/types/domain'
import type { Fase, FaseIndice, FaseResumen } from '@/api/fases'

/**
 * Qué contenido le corresponde a cada sub-fase.
 *
 * Según la sub-fase, el contenido es un formulario propio, una subida de
 * archivos genérica (`evidencia`), o ambos. Este mapa es lo que consulta
 * `FaseView` para decidir qué renderizar; las sub-fases que todavía no tienen
 * su pantalla construida caen en el caso "sin implementar" a propósito, en vez
 * de romper la navegación.
 */

/** Formularios propios ya implementados. Se irá ampliando sprint a sprint. */
export type FormularioFase =
  | 'entorno-externo'
  | 'naturaleza-entidad'
  | 'alcance-objetivo'
  | 'tiempo-recurso'
  | 'matriz-riesgos'
  | 'materialidad'
  | 'muestreo'
  | 'programa-auditoria'
  | 'mpa'

export interface ContenidoSubFase {
  formulario?: FormularioFase
  /** Contexto de evidencia si la sub-fase acepta subida de archivos. */
  evidencia?: ContextoEvidencia
  /** Título del bloque de subida, cuando hay evidencia. */
  tituloEvidencia?: string
  /**
   * La sub-fase organiza sus archivos por ciclo de auditoría. Solo 3.1 y 3.2:
   * son las que se emparejan entre sí por `evidencia.cicloId`.
   */
  conCiclo?: boolean
}

export const CONTENIDO_SUBFASE: Record<string, ContenidoSubFase> = {
  '1.1': { formulario: 'entorno-externo' },
  // 1.2 tenía además su propio bloque de "Análisis de riesgo" (GUIA_FRONTEND, Figura 22). Se quitó
  // el 2026-09-22 a pedido del usuario: junto a los documentos de respaldo eran dos bloques de
  // subida en la misma pantalla, y uno repetía el nombre del de 4.3. Lo que se adjunte acá va a los
  // documentos de respaldo, y la descripción de cada archivo dice qué es. La migración V24 del
  // backend pasó a 'OTRO' lo que ya se había subido.
  '1.2': { formulario: 'naturaleza-entidad' },
  '2.1': { formulario: 'alcance-objetivo' },
  '2.2': { formulario: 'tiempo-recurso' },
  '3.1': {
    evidencia: 'CUESTIONARIO_CI',
    tituloEvidencia: 'Cuestionarios de control interno',
    conCiclo: true,
  },
  '3.2': { evidencia: 'FLUJOGRAMA', tituloEvidencia: 'Flujogramas', conCiclo: true },
  // 4.1 acepta además los EEFF y el Excel de materialidad como adjuntos.
  '4.1': {
    formulario: 'materialidad',
    evidencia: 'ESTADOS_FINANCIEROS',
    tituloEvidencia: 'Estados financieros',
  },
  // 4.2 lleva su propio flujo de tres pasos; el Excel de población lo guarda el
  // backend como evidencia por su cuenta, así que no hay bloque de subida acá.
  '4.2': { formulario: 'muestreo' },
  // 4.3 combina la tabla CRUD, el mapa de calor y el análisis de riesgo adjunto.
  '4.3': {
    formulario: 'matriz-riesgos',
    evidencia: 'ANALISIS_RIESGO',
    tituloEvidencia: 'Análisis de riesgo',
  },
  // 5.1 pasó de ser solo una subida de archivos a tener su formulario (2026-09-28, Figura 35): el
  // programa, procedimiento por procedimiento, vinculado a los riesgos de 4.3. La subida sigue abajo,
  // para el papel de trabajo o el programa en su formato original.
  '5.1': {
    formulario: 'programa-auditoria',
    evidencia: 'PROGRAMA_AUDITORIA',
    tituloEvidencia: 'Archivos del programa de auditoría',
  },
  // 5.2 no se llena: se descarga el borrador que arma el backend y se sube la
  // versión final. El bloque de subida lo maneja el propio panel, porque el
  // endpoint es `mpa/final`, no el genérico de evidencias.
  '5.2': { formulario: 'mpa' },
}

export function contenidoDe(codigo: string | undefined): ContenidoSubFase {
  return (codigo && CONTENIDO_SUBFASE[codigo]) || {}
}

/** true si la sub-fase todavía no tiene pantalla propia construida. */
export function sinImplementar(codigo: string | undefined): boolean {
  const c = contenidoDe(codigo)
  return !c.formulario && !c.evidencia
}

// --- Máquina de estados ---------------------------------------------------

export interface TransicionesFase {
  preparar: boolean
  /** Retirar de revisión: deshacer un "preparar" por error (2026-09-22). */
  retirar: boolean
  aprobar: boolean
  observar: boolean
}

/**
 * Qué transiciones admite un estado, **sin** mirar el rol de quien las pide
 * (eso lo agrega `usePermisos` aparte). Espejo de lo que valida el backend:
 *
 * - `null` / `OBSERVADO` → se puede preparar.
 * - `PREPARADO` → un revisor la aprueba u observa, o el operativo la retira
 *   de revisión (desde el 2026-09-22; antes no había "despreparar" y quien se
 *   equivocaba dependía de que un revisor la observara).
 * - `APROBADO` → terminal, no sale de ahí por API. Retirar tampoco.
 */
export function transicionesDisponibles(estado: EstadoFase): TransicionesFase {
  return {
    preparar: estado === null || estado === 'OBSERVADO',
    retirar: estado === 'PREPARADO',
    aprobar: estado === 'PREPARADO',
    observar: estado === 'PREPARADO',
  }
}

/**
 * A qué estado vuelve una sub-fase al retirarla de revisión. Es la misma regla
 * del backend (`FaseService.retirar`): si tiene una observación, venía de ahí y
 * vuelve a `OBSERVADO` con la observación a la vista; si no, a "Por iniciar".
 * Sirve para decirlo en la confirmación **antes** de hacerlo.
 */
export function estadoAlRetirar(fase: Pick<Fase, 'comentarioObservacion'>): EstadoFase {
  return fase.comentarioObservacion ? 'OBSERVADO' : null
}

/**
 * Una sub-fase del proyecto por su código ("4.3", "3.2"…).
 *
 * Lo necesitan las pantallas que hablan de otra sub-fase: el muestreo (4.2) lee los riesgos de la
 * 4.3 para sugerir un nivel, y los cuestionarios (3.1) enlazan a los flujogramas (3.2). El id de
 * una sub-fase no es adivinable: solo se conoce por el índice del proyecto.
 */
export function fasePorCodigo(
  indice: readonly FaseIndice[] | undefined,
  codigo: string,
): FaseResumen | null {
  return (indice ?? []).flatMap((g) => g.fases).find((f) => f.codigo === codigo) ?? null
}

/**
 * Sub-fases anterior y siguiente a `faseId`, para pasar de una a otra sin
 * volver al proyecto (pedido del usuario, 2026-09-16).
 *
 * Se aplana el índice y se ordena por `orden`, que es el orden del catálogo
 * (1.1 … 5.2): así se cruza de una fase padre a la siguiente (2.2 → 3.1) sin
 * tratarlo como caso aparte. En los extremos devuelve `null`.
 */
export function faseVecinas(
  indice: readonly FaseIndice[] | undefined,
  faseId: number,
): { anterior: FaseResumen | null; siguiente: FaseResumen | null } {
  const todas = (indice ?? []).flatMap((g) => g.fases).sort((a, b) => a.orden - b.orden)
  const i = todas.findIndex((f) => f.id === faseId)
  if (i === -1) return { anterior: null, siguiente: null }
  return { anterior: todas[i - 1] ?? null, siguiente: todas[i + 1] ?? null }
}

/** Con la fase aprobada el backend responde 409 a todo cambio de contenido. */
export function contenidoBloqueado(estado: EstadoFase): boolean {
  return estado === 'APROBADO'
}
