import { normalizarError, type ErrorApi } from '@/api/http'
import { toastError } from '@/lib/toast'

export type { ErrorApi }
export { normalizarError }

/** Mensaje corto y legible de cualquier error, para mostrar en la UI. */
export function mensajeError(error: unknown): string {
  return normalizarError(error).detail
}

/**
 * Muestra el error como Toast. Para errores "generales" (no de un campo puntual
 * de formulario). Devuelve el `ErrorApi` normalizado por si el caller lo necesita.
 */
export function mostrarError(error: unknown, summary?: string): ErrorApi {
  const e = normalizarError(error)
  toastError(e.detail, summary ?? e.title)
  return e
}

/**
 * Errores por campo (para inyectar en un `<Form>`). Solo devuelve algo útil
 * ante un 400 de validación; en cualquier otro caso, `{}` (usar `mostrarError`).
 */
export function erroresPorCampo(error: unknown): Record<string, string> {
  return normalizarError(error).errores ?? {}
}

/**
 * ¿El error es el 409 de bloqueo optimista al guardar un formulario de fase?
 *
 * Todo lo que se edita con "Guardar" lleva `version` en el `GET` y el `PUT`:
 * 1.1, 1.2, 2.1, 2.2 y, desde el 2026-09-16, materialidad (4.1), la
 * configuración del muestreo (4.2) y la edición de un riesgo (4.3). Si alguien
 * guardó **mientras tenías el formulario abierto**, el backend responde 409
 * "Conflicto de edición" y no escribe nada: gana el primero y el segundo se
 * entera, en vez de pisar al otro sin aviso.
 */
export function esConflictoDeEdicion(error: unknown): boolean {
  const e = normalizarError(error)
  return e.status === 409 && /conflicto de edición/i.test(e.title ?? '')
}

/** El 409 de quien revisó el flujograma de un ciclo (3.2, V63) mirando archivos que ya cambiaron. */
export function esFlujogramaDesactualizado(error: unknown): boolean {
  const e = normalizarError(error)
  return e.status === 409 && /flujograma desactualizado/i.test(e.title ?? '')
}

/**
 * ¿El 403 es el candado de contraseña temporal?
 *
 * Cuando un administrador restablece la contraseña de alguien, esa cuenta puede
 * iniciar sesión pero el backend le responde 403 en todo salvo ver su perfil,
 * cambiar su contraseña y cerrar sesión, hasta que defina una propia.
 *
 * **Hay que distinguirlo de un 403 de permisos, y no es un detalle cosmético.**
 * Los dos son 403, pero significan lo contrario: "no tienes permiso para esto"
 * es un callejón, y este otro es un desvío con salida. Sin distinguirlos, el
 * candado terminaría **expulsando** al usuario en vez de encerrarlo — ver
 * `sesionRechazada` acá abajo, que trata cualquier 403 como sesión inválida.
 *
 * Se reconoce por el `title`, igual que `esConflictoDeEdicion`. El backend lo
 * manda a propósito distinto del 403 genérico (`PasswordTemporalFilter`).
 */
export function esContrasenaTemporalPendiente(error: unknown): boolean {
  const e = normalizarError(error)
  return e.status === 403 && /contraseña temporal/i.test(e.title ?? '')
}

/**
 * ¿El servidor **rechazó la sesión**, o simplemente no se pudo preguntar?
 *
 * Son cosas distintas y conviene no confundirlas: un 401/403 dice que las
 * credenciales no valen y toca volver a entrar; un error de red, un timeout o
 * un 500 no dicen nada sobre la sesión — el token sigue siendo bueno y lo
 * único que pasó es que el servidor no contestó.
 *
 * Tratarlos igual tenía una consecuencia concreta: con el backend apagado, la
 * aplicación **borraba los tokens** y mandaba al login (verificado el
 * 2026-09-09, cortando la API con el navegador).
 *
 * El 403 del candado de contraseña temporal queda afuera a propósito: ahí la
 * sesión es perfectamente válida — de hecho hace falta que lo sea para poder
 * definir la contraseña nueva. Cerrarla sería expulsar a alguien por estar
 * justo donde tiene que estar.
 */
export function sesionRechazada(error: unknown): boolean {
  const status = normalizarError(error).status
  if (status === 403 && esContrasenaTemporalPendiente(error)) return false
  return status === 401 || status === 403
}

/**
 * Quita del mapa de errores los de una lista dinámica, dejando intactos los de
 * los demás campos.
 *
 * Hace falta porque los errores de una lista se indexan por **posición**
 * (`competidores.1.razonSocial`). Al borrar una fila, las posiciones de las que
 * siguen cambian, así que un error que quedó guardado pasa a señalar la fila
 * equivocada — el usuario ve el mensaje sobre un campo que está bien. Borrar
 * todo el mapa lo evitaría, pero de paso se llevaría los errores de los campos
 * de texto, que no tienen nada que ver.
 */
export function sinErroresDeLista(
  errores: Record<string, string>,
  prefijo: string,
): Record<string, string> {
  return Object.fromEntries(
    Object.entries(errores).filter(([clave]) => !clave.startsWith(`${prefijo}.`)),
  )
}
