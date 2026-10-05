/**
 * Confeti con los colores de la UCB al aprobar una sub-fase (2026-10-02, pedido del autor: «funciones, animaciones…
 * que se vean llamativas»). Aprobar es la firma final y sin vuelta atrás: el único momento del sistema que merece
 * celebrarse.
 *
 * Es la excepción documentada al techo de 300 ms: dura lo que tarda en caer, pero es un `<canvas>` que la librería
 * crea y retira sola, responde a un clic explícito y **no aparece** con `prefers-reduced-motion`
 * (`disableForReducedMotion`). Se carga recién al usarse, para no sumarle peso a la carga inicial; si algo falla
 * (un navegador sin canvas), no pasa nada: la aprobación ya quedó hecha.
 */
export async function celebrar(): Promise<void> {
  await lanzar({ particleCount: 140, spread: 80, startVelocity: 42, origin: { y: 0.3 } })
}

/**
 * Un confeti más chico, que sale de un elemento: el anillo del índice de una ficha, al completar su último apartado
 * (2026-10-04, pedido del autor: «algo flashy para que se impresione el cliente»). Mismas reglas que el de aprobar.
 */
export async function celebrarDesde(elemento: Element): Promise<void> {
  const r = elemento.getBoundingClientRect()
  await lanzar({
    particleCount: 70,
    spread: 70,
    startVelocity: 28,
    scalar: 0.8,
    origin: {
      x: (r.left + r.width / 2) / window.innerWidth,
      y: (r.top + r.height / 2) / window.innerHeight,
    },
  })
}

async function lanzar(opciones: {
  particleCount: number
  spread: number
  startVelocity: number
  scalar?: number
  origin: { x?: number; y: number }
}): Promise<void> {
  if (typeof window === 'undefined' || !document.createElement('canvas').getContext?.('2d')) return
  try {
    const { default: confetti } = await import('canvas-confetti')
    void confetti({
      ...opciones,
      colors: ['#005289', '#1EABD4', '#FFCD00', '#FFFFFF'],
      disableForReducedMotion: true,
      zIndex: 3000,
    })
  } catch {
    // Decorativo: si no se puede, no se muestra.
  }
}
