import type { EstadoFase } from '@/types/domain'

/**
 * Reglas de borrado de un proyecto.
 *
 * El borrado es **físico y en cascada**: se lleva las 11 fases, sus contenidos,
 * las evidencias, el equipo y las invitaciones. No hay papelera ni forma de
 * deshacerlo. Lo único que sobrevive es la fila de `auditoria_log` con la acción
 * `PROYECTO_ELIMINADO`.
 *
 * El backend permite borrar a cualquier **revisor** del proyecto
 * (`esRevisor` = SUPERADMIN, GERENTE o SUPERVISOR) siempre que no haya fases
 * aprobadas. La UI es **más estricta a propósito** y solo se lo ofrece al
 * SUPERADMIN: en este sistema los roles de proyecto los tienen estudiantes, y
 * el guard del servidor solo protege el trabajo *aprobado* — un equipo con ocho
 * fases preparadas y ninguna aprobada todavía podría perderlo entero por un
 * clic de su propio gerente. El caso legítimo (un proyecto creado por error)
 * cuesta pedirlo al administrador; el caso malo cuesta medio semestre.
 *
 * Si algún día se decide que los revisores también puedan borrar, lo correcto
 * es endurecer la regla **en el backend** (ninguna fase con estado distinto de
 * `null`), no aflojarla acá.
 */

/** Lo mínimo que hace falta de cada sub-fase para decidir. */
export interface FaseParaBorrado {
  estado: EstadoFase
}

/**
 * Motivo por el que este proyecto no se puede borrar, o `null` si sí se puede.
 * El texto se muestra tal cual, así que explica la causa en vez de limitarse a
 * decir que no.
 */
export function motivoBloqueoBorrarProyecto(
  esSuperadmin: boolean,
  fases: FaseParaBorrado[] | undefined,
): string | null {
  if (!esSuperadmin) {
    return 'Solo un administrador del sistema puede borrar un proyecto.'
  }
  // Mientras el índice no cargue no se puede afirmar que no haya aprobadas: se
  // bloquea por precaución, no se asume lo permisivo.
  if (!fases) {
    return 'Cargando las sub-fases del proyecto…'
  }
  if (fases.some((f) => f.estado === 'APROBADO')) {
    return 'Este proyecto tiene fases aprobadas: es trabajo terminado y calificado, y no se puede borrar.'
  }
  return null
}

/**
 * Cuánto contenido se perdería, para decirlo con números en la confirmación en
 * vez de un genérico "esta acción no se puede deshacer".
 */
export function resumenDeLoQueSeBorra(fases: FaseParaBorrado[] | undefined): string {
  const conContenido = (fases ?? []).filter((f) => f.estado !== null).length
  if (conContenido === 0) return 'Este proyecto no tiene ninguna sub-fase trabajada todavía.'
  return conContenido === 1
    ? 'Se perderá 1 sub-fase con contenido cargado, junto con sus archivos y su historial.'
    : `Se perderán ${conContenido} sub-fases con contenido cargado, junto con sus archivos y su historial.`
}
