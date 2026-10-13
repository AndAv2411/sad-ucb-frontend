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
  | 'asuntos-clave'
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
  // La fase 5 se reordenó el 2026-09-30 a pedido de auditoría (backend V36): 5.1 Asuntos clave de
  // auditoría (nueva), 5.2 MPA, 5.3 Planificación detallada (el programa, que antes era la 5.1).
  //
  // 5.1 son los asuntos clave (B7 del Dr. Mendoza, backend V53): varios, cada uno con un título y tres
  // campos, en fichas como las de los hallazgos (lo que auditoría pidió). Sin subida propia: los
  // documentos de respaldo de `FaseView`, que tienen todas las sub-fases, siguen ahí.
  '5.1': { formulario: 'asuntos-clave' },
  //
  // 5.2 no se llena: se descarga el borrador que arma el backend y se sube la
  // versión final. El bloque de subida lo maneja el propio panel, porque el
  // endpoint es `mpa/final`, no el genérico de evidencias.
  '5.2': { formulario: 'mpa' },
  // 5.3 es el programa, procedimiento por procedimiento, vinculado a los riesgos de 4.3 (Figura 35).
  // La subida sigue abajo, para el papel de trabajo o el programa en su formato original.
  '5.3': {
    formulario: 'programa-auditoria',
    evidencia: 'PROGRAMA_AUDITORIA',
    tituloEvidencia: 'Archivos del programa de auditoría',
  },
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
  /** Revisar: el gerente o el supervisor firman la revisión (2026-09-30). */
  revisar: boolean
  /** Deshacer la revisión: un "revisar" por error. */
  deshacerRevision: boolean
  /** Aprobar: el socio, sobre lo revisado. */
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
    preparar: estado === null || estado === 'EN_PROCESO' || estado === 'OBSERVADO',
    retirar: estado === 'PREPARADO',
    revisar: estado === 'PREPARADO',
    deshacerRevision: estado === 'REVISADO',
    aprobar: estado === 'REVISADO',
    observar: estado === 'PREPARADO' || estado === 'REVISADO',
  }
}

/**
 * A qué estado vuelve una sub-fase al retirarla de revisión. Es la misma regla
 * del backend (`FaseService.retirar`): si tiene una observación, venía de ahí y
 * vuelve a `OBSERVADO` con la observación a la vista; si no, a `EN_PROCESO` (desde el 2026-09-30; antes, a "Por
 * iniciar"). Sirve para decirlo en la confirmación **antes** de hacerlo.
 */
export function estadoAlRetirar(fase: Pick<Fase, 'comentarioObservacion'>): EstadoFase {
  return fase.comentarioObservacion ? 'OBSERVADO' : 'EN_PROCESO'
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

/**
 * Con la fase aprobada el backend responde 409 a todo cambio de contenido, y desde el 2026-09-30
 * también con la fase revisada: lo que el socio aprueba tiene que ser lo que el revisor revisó.
 */
export function contenidoBloqueado(estado: EstadoFase): boolean {
  return estado === 'APROBADO' || estado === 'REVISADO'
}

/**
 * Por qué no se pueden tocar los archivos de una sub-fase, en palabras (2026-10-13): antes la 3.1 y la 3.2 decían
 * «La fase está aprobada» también con la fase revisada, y al administrador que mira sin ser del equipo. A él no se le
 * dice nada acá: el aviso de solo lectura de arriba (`EncabezadoFase`) ya lo explica.
 */
export function avisoArchivosBloqueados(estado: EstadoFase, soloLecturaPorAdministracion: boolean): string | null {
  if (soloLecturaPorAdministracion) return null
  if (estado === 'APROBADO') return 'La sub-fase está aprobada: no se pueden agregar, reemplazar ni eliminar archivos.'
  if (estado === 'REVISADO') return 'La sub-fase está revisada: no se pueden agregar, reemplazar ni eliminar archivos.'
  return null
}
