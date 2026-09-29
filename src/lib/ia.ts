/**
 * Reglas de la asistencia de IA que comparten los dos puntos del candado (4.3 y 5.1).
 *
 * Justificación de la aceptación (pedido del usuario, 2026-09-28): quien acepta una sugerencia de la IA tiene que
 * decir por qué. Espejo de `JustificacionAceptacion` del backend: mismo mínimo y mismo máximo, para que el botón no
 * se habilite con algo que el servidor va a rechazar.
 */
export const MINIMO_JUSTIFICACION = 10
export const MAXIMO_JUSTIFICACION = 2000

export function justificacionValida(texto: string | null | undefined): boolean {
  const largo = (texto ?? '').trim().length
  return largo >= MINIMO_JUSTIFICACION && largo <= MAXIMO_JUSTIFICACION
}

/** El mensaje del campo mientras no alcanza, o `''` si ya está bien. */
export function avisoJustificacion(texto: string | null | undefined): string {
  const largo = (texto ?? '').trim().length
  if (largo > MAXIMO_JUSTIFICACION) return `Máximo ${MAXIMO_JUSTIFICACION} caracteres`
  if (largo < MINIMO_JUSTIFICACION) {
    return `Explica por qué la aceptas (al menos ${MINIMO_JUSTIFICACION} caracteres)`
  }
  return ''
}
