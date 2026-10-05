import { nextTick, ref, watch } from 'vue'

/**
 * Modo claro/oscuro. Aplica la clase `.app-dark` en <html> (configurada como
 * `darkModeSelector` en `main.ts`). Persiste la preferencia en localStorage;
 * si no hay ninguna, sigue la del sistema.
 */

type Tema = 'claro' | 'oscuro'
const CLAVE = 'sad_ucb.tema'

function leerGuardado(): Tema | null {
  const v = localStorage.getItem(CLAVE)
  return v === 'claro' || v === 'oscuro' ? v : null
}

function prefiereSistemaOscuro(): boolean {
  return window.matchMedia?.('(prefers-color-scheme: dark)').matches ?? false
}

function prefiereMenosMovimiento(): boolean {
  return window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false
}

function aplicar(tema: Tema): void {
  document.documentElement.classList.toggle('app-dark', tema === 'oscuro')
}

/** Se llama una vez en `main.ts`, antes de montar, para evitar el flash. */
export function aplicarTemaGuardado(): void {
  aplicar(leerGuardado() ?? (prefiereSistemaOscuro() ? 'oscuro' : 'claro'))
}

const tema = ref<Tema>(leerGuardado() ?? (prefiereSistemaOscuro() ? 'oscuro' : 'claro'))

watch(tema, (t) => {
  aplicar(t)
  localStorage.setItem(CLAVE, t)
})

/** La duración del revelado: `--movimiento-lento`, el techo de la escala de movimiento. */
const DURACION_REVELADO = 300

/**
 * Cambia el tema con un **revelado circular** desde el botón que se pulsó (2026-10-02, pedido del autor: algo
 * «llamativo»): el tema nuevo se abre como un círculo que crece hasta cubrir la pantalla.
 *
 * Usa la View Transitions API: el navegador saca una foto de la pantalla, aplica el cambio y anima entre las dos, así
 * que no hace falta duplicar nada. Donde no existe (navegadores viejos), con `prefers-reduced-motion` o sin el clic
 * de origen (el teclado sí trae coordenadas: las del centro del botón), el cambio es directo, como antes.
 */
function alternarConRevelado(evento?: MouseEvent): void {
  const nuevo: Tema = tema.value === 'oscuro' ? 'claro' : 'oscuro'
  const doc = document as Document & {
    startViewTransition?: (actualizar: () => Promise<void> | void) => { ready: Promise<void> }
  }
  if (!doc.startViewTransition || prefiereMenosMovimiento() || !evento) {
    tema.value = nuevo
    return
  }

  // El centro del botón: un clic con el teclado llega con coordenadas (0, 0).
  const boton = (evento.currentTarget as HTMLElement | null)?.getBoundingClientRect()
  const x = boton ? boton.left + boton.width / 2 : evento.clientX
  const y = boton ? boton.top + boton.height / 2 : evento.clientY
  const radio = Math.hypot(Math.max(x, innerWidth - x), Math.max(y, innerHeight - y))

  const transicion = doc.startViewTransition(async () => {
    // Dentro de la transición el cambio tiene que estar en el DOM al terminar esta función: se aplica en el acto (el
    // `watch` lo repite, sin efecto) y se espera a que Vue cambie el ícono del sol y la luna.
    tema.value = nuevo
    aplicar(nuevo)
    await nextTick()
  })
  void transicion.ready.then(() => {
    document.documentElement.animate(
      { clipPath: [`circle(0px at ${x}px ${y}px)`, `circle(${radio}px at ${x}px ${y}px)`] },
      {
        duration: DURACION_REVELADO,
        easing: 'cubic-bezier(0.22, 0.61, 0.36, 1)',
        pseudoElement: '::view-transition-new(root)',
      },
    )
  })
}

export function useTema() {
  return {
    tema,
    esOscuro: () => tema.value === 'oscuro',
    alternar: alternarConRevelado,
  }
}
