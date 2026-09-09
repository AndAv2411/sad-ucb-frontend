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
 * Las entidades de contenido (`EntornoExterno`, `NaturalezaEntidad`,
 * `AlcanceObjetivo`, `TiempoRecurso`) llevan `@Version`, y el backend traduce
 * `OptimisticLockingFailureException` a **409 "Conflicto de edición"**.
 *
 * **Ojo con el alcance real:** como el `PUT` no lleva ningún número de versión,
 * esto NO detecta "alguien editó mientras tenías el formulario abierto" — eso
 * pasa sin conflicto y gana quien guarda último. Solo salta cuando dos escrituras
 * coinciden **en vuelo**. Se distingue igual porque, cuando ocurre, lo que hay
 * que hacer es recargar y no reintentar a ciegas.
 */
export function esConflictoDeEdicion(error: unknown): boolean {
  const e = normalizarError(error)
  return e.status === 409 && /conflicto de edición/i.test(e.title ?? '')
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
 */
export function sesionRechazada(error: unknown): boolean {
  const status = normalizarError(error).status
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
