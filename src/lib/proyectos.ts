import {
  esDireccion,
  esRevisor,
  esSocio,
  etiquetaEstadoFase,
  puedeRevisarRol,
  type EstadoFase,
  type RolProyecto,
} from '@/types/domain'

/**
 * Reglas de borrado de un proyecto.
 *
 * El borrado es **físico y en cascada**: se lleva las 12 fases, sus contenidos,
 * las evidencias, el equipo y las invitaciones. No hay papelera ni forma de
 * deshacerlo. Lo único que sobrevive es la fila de `auditoria_log` con la acción
 * `PROYECTO_ELIMINADO`.
 *
 * El backend permite borrar a la **dirección** del proyecto (`esDireccion`:
 * socio, gerente o supervisor; y al ADMINISTRADOR) siempre que no haya fases
 * aprobadas. La UI es **más estricta a propósito** y solo se lo ofrece al
 * ADMINISTRADOR: en este sistema los roles de proyecto los tienen estudiantes, y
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
  esAdministrador: boolean,
  fases: FaseParaBorrado[] | undefined,
): string | null {
  if (!esAdministrador) {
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

// --- Cambio de rol de un miembro ------------------------------------------

/**
 * Reglas para cambiarle el rol a un miembro del equipo.
 *
 * **Espeja lo que el backend aplica** (verificado el 2026-09-08). No duplica la
 * regla por gusto: sirve para no dibujar un control que va a fallar, y para
 * poder decir *por qué* antes de que el usuario haga clic.
 *
 * Las dos reglas del servidor:
 *
 * 1. **Solo la dirección** (socio, gerente o supervisor; `esDireccion`) reparte
 *    roles; un operativo recibe 403. Entre ellos no se distingue, porque el
 *    backend tampoco lo hace: un supervisor puede cambiarle el rol a un gerente.
 * 2. **Nadie cambia su propio rol** — 409 `CambioRolPropioException`. Cierra la
 *    autopromoción sin romper el caso legítimo: quien necesita otro rol se lo
 *    pide a otro revisor, igual que en el mundo real nadie firma su propio
 *    ascenso.
 *
 * La regla 2 **no exceptúa al ADMINISTRADOR**, y este helper tampoco. Se probó a
 * propósito: un ADMINISTRADOR que además es miembro del proyecto recibe el mismo
 * 409 sobre su propia fila. Se podría argumentar que la excepción sería inocua
 * —su poder viene del rol de sistema, no del de proyecto—, pero ofrecer un botón
 * que siempre termina en error es peor que no ofrecerlo.
 *
 * **[ACTUALIZACIÓN — 2026-09-20]** El rol de sistema dejó de entrar en esta
 * decisión: repartir roles es un PUT, y desde la separación de funciones el
 * administrador que no es miembro recibe 403. Si además es miembro, lo que vale
 * es su rol de proyecto, como el de cualquiera. Por eso el parámetro
 * `esAdministrador` desapareció en vez de quedar en `false`: no es que hoy dé
 * falso, es que ya no interviene.
 *
 * Historia, porque explica por qué existe este archivo: hasta el 2026-09-08 el
 * endpoint solo pedía `esMiembro`, así que un JUNIOR podía ascenderse a GERENTE
 * y aprobar sus propias fases. Se encontró al implementar esta pantalla, se
 * atajó acá primero —cuando era una guarda de UI y **no** una protección— y el
 * backend lo cerró después.
 */
export function motivoBloqueoCambiarRol(
  /** Rol de quien intenta el cambio, en ESTE proyecto. `null` si no es miembro. */
  rolPropio: RolProyecto | null,
  /** ¿La fila que se quiere tocar es la de uno mismo? */
  esUnoMismo: boolean,
): string | null {
  if (esUnoMismo) {
    return 'No puedes cambiarte el rol a ti mismo. Pídeselo a otro revisor del proyecto.'
  }
  if (!esDireccion(rolPropio)) {
    return 'Solo el socio, un gerente o un supervisor del proyecto pueden cambiar roles.'
  }
  return null
}

/**
 * Motivo por el que **este rol nuevo** dejaría al proyecto sin cobertura, o
 * `null` si el cambio es viable.
 *
 * Duplica del lado del cliente el `validarBalanceMinimo` del backend, que
 * responde 409. No se hace para ahorrarse la llamada —el 409 se muestra igual si
 * llega— sino para poder **atenuar la opción imposible en el desplegable** en
 * vez de dejar elegirla y fallar después.
 *
 * La regla del servidor: el proyecto no puede quedar sin nadie que pueda
 * **revisar** (gerente, supervisor o, desde el 2026-09-30, socio). Hasta V37
 * tampoco podía quedar sin operativos; desde que cualquier miembro elabora, esa
 * parte ya no existe.
 */
export function motivoRolDejariaSinCobertura(
  rolActual: RolProyecto,
  rolNuevo: RolProyecto,
  /** Los roles de los **demás** miembros del proyecto (sin el afectado). */
  rolesDeLosDemas: RolProyecto[],
): string | null {
  if (rolActual === rolNuevo) return null

  if (puedeRevisarRol(rolActual) && !puedeRevisarRol(rolNuevo) && !rolesDeLosDemas.some(puedeRevisarRol)) {
    return 'Es el único del proyecto que puede revisar fases (gerente, supervisor o socio): sin al menos uno, nadie podría revisarlas.'
  }
  // Hasta el 2026-09-30 tampoco se podía dejar al proyecto sin operativos, porque solo ellos preparaban.
  // Desde que cualquier miembro elabora, el backend quitó esa regla.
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

export interface ProgresoProyecto {
  /** % de sub-fases **aprobadas**: es el número que se muestra como progreso. */
  porcentaje: number
  /** % de sub-fases con trabajo pero sin aprobar (preparadas u observadas): el tramo claro de la barra. */
  porcentajeEnCurso: number
  aprobadas: number
  enCurso: number
  total: number
}

/**
 * Progreso total de un proyecto para el listado (pedido del usuario, 2026-09-16).
 *
 * **El porcentaje cuenta aprobadas, no iniciadas.** La portada del proyecto
 * muestra "% iniciado" por fase padre, pero como progreso total eso engaña: un
 * proyecto con las 12 sub-fases preparadas y ninguna aprobada marcaría 100 % sin
 * tener nada terminado. Lo que está en curso se muestra aparte, como tramo claro
 * de la barra, para que un proyecto con trabajo hecho no parezca vacío.
 *
 * Los porcentajes se redondean hacia abajo: un proyecto con 10 de 11 aprobadas
 * dice 90 %, nunca un 100 % que no es.
 */
export function progresoProyecto(p: {
  fasesTotal: number
  fasesAprobadas: number
  fasesIniciadas: number
}): ProgresoProyecto {
  const total = Math.max(0, p.fasesTotal)
  const aprobadas = Math.min(Math.max(0, p.fasesAprobadas), total)
  const enCurso = Math.min(Math.max(0, p.fasesIniciadas - aprobadas), total - aprobadas)
  if (total === 0) return { porcentaje: 0, porcentajeEnCurso: 0, aprobadas: 0, enCurso: 0, total: 0 }
  const porcentaje = Math.floor((aprobadas / total) * 100)
  const hastaEnCurso = Math.floor(((aprobadas + enCurso) / total) * 100)
  return { porcentaje, porcentajeEnCurso: hastaEnCurso - porcentaje, aprobadas, enCurso, total }
}

/**
 * Lo que le falta al equipo (2026-09-30): sin socio nadie aprueba, y sin gerente ni supervisor
 * revisa el socio, si lo hay. El backend manda lo mismo en el listado (`faltaSocio`,
 * `faltaRevisor`); esto lo calcula desde los roles, para la página del proyecto.
 */
export function faltantesDelEquipo(roles: RolProyecto[]): { faltaSocio: boolean; faltaRevisor: boolean } {
  return { faltaSocio: !roles.some(esSocio), faltaRevisor: !roles.some(esRevisor) }
}

/** Un aviso del equipo, con su rótulo corto para el listado de proyectos. */
export interface AvisoEquipo {
  rotulo: string
  aviso: string
}

/**
 * Los avisos, con un rótulo corto para la etiqueta del listado (2026-10-02: la frase entera repetida en cada fila
 * tapaba la lista). Vacío si el equipo está completo.
 */
export function avisosDelEquipoConRotulo(f: { faltaSocio: boolean; faltaRevisor: boolean }): AvisoEquipo[] {
  const avisos: AvisoEquipo[] = []
  // Desde que el socio revisa, que falte el gerente o el supervisor no deja nada trabado si hay socio: él revisa
  // y aprueba. Igual se avisa, porque así las dos firmas quedan a nombre de la misma persona.
  if (f.faltaRevisor && f.faltaSocio) {
    avisos.push({
      rotulo: 'Sin revisor',
      aviso: 'No tiene gerente, supervisor ni socio: nadie puede revisar sus sub-fases.',
    })
  } else if (f.faltaRevisor) {
    avisos.push({
      rotulo: 'Sin gerente ni supervisor',
      aviso: 'No tiene gerente ni supervisor: el socio tendrá que revisar y también aprobar sus sub-fases.',
    })
  }
  if (f.faltaSocio) {
    avisos.push({ rotulo: 'Sin socio', aviso: 'No tiene socio: nadie puede aprobar sus sub-fases.' })
  }
  return avisos
}

/** Los avisos, en palabras, para el mensaje amarillo. Vacío si el equipo está completo. */
export function avisosDelEquipo(f: { faltaSocio: boolean; faltaRevisor: boolean }): string[] {
  return avisosDelEquipoConRotulo(f).map((a) => a.aviso)
}

/** Un tramo del anillo de avance del proyecto: un estado de sub-fase y cuántas hay en él. */
export interface TramoAvance {
  /** El estado; `null` es «Por iniciar». */
  estado: EstadoFase
  etiqueta: string
  cantidad: number
}

/**
 * Las sub-fases del proyecto contadas por estado, para el anillo de avance del detalle (2026-10-02). Van en el orden
 * del anillo —de lo más avanzado a lo que falta empezar— y sin los estados vacíos. Observado va junto a los
 * avanzados porque ya pasó por una revisión.
 */
export function tramosDeAvance(fases: { estado: EstadoFase }[]): TramoAvance[] {
  const orden: EstadoFase[] = ['APROBADO', 'REVISADO', 'PREPARADO', 'OBSERVADO', 'EN_PROCESO', null]
  return orden
    .map((estado) => ({
      estado,
      etiqueta: etiquetaEstadoFase(estado),
      cantidad: fases.filter((f) => (f.estado ?? null) === estado).length,
    }))
    .filter((t) => t.cantidad > 0)
}

/**
 * La declaración de independencia de un miembro (V71; NIA 220), en palabras y con ícono, no solo en color: pendiente,
 * declarada sin situaciones, o con una situación informada (cuyo texto solo llega a quien puede verlo).
 */
export function estadoIndependencia(m: {
  independenciaDeclaradaEn?: string | null
  independenciaConSituacion?: boolean
}): { texto: string; icono: string } {
  if (!m.independenciaDeclaradaEn) return { texto: 'Independencia pendiente', icono: 'pi pi-clock' }
  if (m.independenciaConSituacion) return { texto: 'Informó una situación', icono: 'pi pi-exclamation-circle' }
  return { texto: 'Independencia declarada', icono: 'pi pi-shield' }
}
