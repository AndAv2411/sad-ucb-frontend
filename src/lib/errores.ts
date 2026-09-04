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
