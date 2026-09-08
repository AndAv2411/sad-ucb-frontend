import { esOperativo, esRevisor, type EstadoFase, type RolProyecto } from '@/types/domain'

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

// --- Cambio de rol de un miembro ------------------------------------------

/**
 * Reglas para cambiarle el rol a un miembro del equipo.
 *
 * **El backend no protege esto.** `PUT /proyectos/{id}/miembros/{usuarioId}`
 * solo exige `esMiembro`: no pide rol revisor y no impide que alguien se cambie
 * el rol **a sí mismo**. O sea que, tal como está el servidor, un JUNIOR puede
 * ascenderse a GERENTE y a continuación aprobar sus propias fases — y en este
 * sistema los roles de proyecto los tienen estudiantes, así que eso vacía la
 * supervisión docente que es el punto de la herramienta.
 *
 * Es la misma forma del auto-bloqueo de SUPERADMIN de `lib/usuarios`: una
 * acción irreversible en la práctica que el servidor deja pasar. La diferencia
 * es que allá el daño era perder el acceso y acá es ganarlo.
 *
 * ⚠️ Como toda regla que vive solo en el cliente, **esto no es una protección**:
 * cualquiera con la sesión abierta puede llamar al endpoint por su cuenta. Es lo
 * que evita el error honesto y deja la intención escrita, no lo que impide el
 * abuso. El arreglo real es del backend y está pedido.
 *
 * Las dos reglas y por qué esas:
 *
 * 1. **Solo un revisor** (o un SUPERADMIN) reparte roles. Es coherente con el
 *    resto del sistema: quien aprueba fases es quien decide quién prepara.
 *    Entre GERENTE y SUPERVISOR no se distingue, porque el backend tampoco lo
 *    hace: los dos son `esRevisor` y comparten permisos en todas las demás
 *    operaciones. Un supervisor puede entonces cambiarle el rol a un gerente.
 * 2. **Ningún miembro cambia su propio rol**, ni siquiera un GERENTE. Bloquear
 *    solo la acción sobre uno mismo alcanza para cerrar la autopromoción sin
 *    romper el caso legítimo — quien necesita otro rol se lo pide a otro
 *    revisor, igual que en el mundo real nadie firma su propio ascenso.
 *
 * **El SUPERADMIN queda fuera de la regla 2 a propósito**, y no es una
 * inconsistencia: su poder no viene del rol de proyecto sino del rol de
 * sistema, así que cambiárselo no le suma ni le quita nada (el bypass de
 * `usePermisos` sigue vigente aunque se ponga JUNIOR). Prohibírselo sería
 * fricción sin ninguna garantía a cambio, y le cierra el caso legítimo de
 * corregir el rol con el que quedó al crear un proyecto. Los estudiantes —que
 * son el motivo real de esta guarda— nunca son SUPERADMIN.
 */
export function motivoBloqueoCambiarRol(
  /** Rol de quien intenta el cambio, en ESTE proyecto. `null` si no es miembro. */
  rolPropio: RolProyecto | null,
  esSuperadmin: boolean,
  /** ¿La fila que se quiere tocar es la de uno mismo? */
  esUnoMismo: boolean,
): string | null {
  if (esUnoMismo && !esSuperadmin) {
    return 'No puedes cambiarte el rol a ti mismo. Pídeselo a otro revisor del proyecto.'
  }
  if (!esSuperadmin && !esRevisor(rolPropio)) {
    return 'Solo un revisor del proyecto (gerente o supervisor) puede cambiar roles.'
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
 * La regla del servidor: el proyecto no puede quedar sin ningún revisor ni sin
 * ningún operativo, porque sin uno de los dos nadie salvo un SUPERADMIN puede
 * preparar o aprobar fases.
 */
export function motivoRolDejariaSinCobertura(
  rolActual: RolProyecto,
  rolNuevo: RolProyecto,
  /** Los roles de los **demás** miembros del proyecto (sin el afectado). */
  rolesDeLosDemas: RolProyecto[],
): string | null {
  if (rolActual === rolNuevo) return null

  if (esRevisor(rolActual) && !esRevisor(rolNuevo) && !rolesDeLosDemas.some(esRevisor)) {
    return 'Es el único revisor del proyecto: sin al menos uno, nadie podría aprobar fases.'
  }
  if (esOperativo(rolActual) && !esOperativo(rolNuevo) && !rolesDeLosDemas.some(esOperativo)) {
    return 'Es el único operativo del proyecto: sin al menos uno, nadie podría preparar fases.'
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
