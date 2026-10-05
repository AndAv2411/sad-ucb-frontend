/**
 * Utilidades de las animaciones hechas en JavaScript (2026-10-02): los números que cuentan del panel y del avance del
 * proyecto. Las de CSS siguen la escala de `main.css`.
 */

/** Sale rápido y frena al final, como `--movimiento-curva`. `t` entre 0 y 1. */
export function curvaDeSalida(t: number): number {
  const p = Math.min(1, Math.max(0, t))
  return 1 - (1 - p) ** 3
}

/** El número que se muestra a mitad de camino entre `desde` y `hasta`, redondeado. */
export function valorIntermedio(desde: number, hasta: number, progreso: number): number {
  return Math.round(desde + (hasta - desde) * curvaDeSalida(progreso))
}

/** Si se pidió menos movimiento: entonces los números aparecen directamente con su valor. */
export function prefiereMenosMovimiento(): boolean {
  return typeof window !== 'undefined' && (window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false)
}
