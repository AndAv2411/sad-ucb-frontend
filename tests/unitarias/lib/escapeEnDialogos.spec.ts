import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { instalarEscapeEnDialogos } from '@/lib/escapeEnDialogos'

/**
 * El caso que originó el módulo: dentro de un diálogo, `Select` de PrimeVue
 * detiene el Escape aunque su desplegable esté cerrado, y el `Dialog` —que
 * escucha en `document`, en burbuja— nunca se entera.
 *
 * Los tests montan esa situación a mano en vez de usar los componentes reales:
 * lo que hay que fijar es **la regla**, no el detalle interno de PrimeVue de
 * esta versión.
 */

let desinstalar: () => void

/** Un diálogo con su botón de cerrar y un control adentro. */
function montarDialogo(opciones: { conBotonCerrar?: boolean } = {}) {
  const { conBotonCerrar = true } = opciones
  const dialogo = document.createElement('div')
  dialogo.className = 'p-dialog'

  const cerrar = document.createElement('button')
  cerrar.className = 'p-dialog-close-button'
  const alCerrar = vi.fn<() => void>(() => dialogo.remove())
  cerrar.addEventListener('click', alCerrar)
  if (conBotonCerrar) dialogo.appendChild(cerrar)

  const campo = document.createElement('span')
  campo.className = 'p-select-label'
  dialogo.appendChild(campo)

  document.body.appendChild(dialogo)
  return { dialogo, campo, alCerrar }
}

/** Deja de propagar el Escape, como hace `Select`. */
function tragarEscape(el: Element) {
  el.addEventListener('keydown', (e) => {
    if ((e as KeyboardEvent).key === 'Escape') e.stopPropagation()
  })
}

const escape = (desde: Element) =>
  desde.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }))

beforeEach(() => {
  vi.useFakeTimers()
  desinstalar = instalarEscapeEnDialogos()
})

afterEach(() => {
  desinstalar()
  vi.useRealTimers()
  document.body.innerHTML = ''
})

describe('Escape dentro de un diálogo', () => {
  it('cierra el diálogo cuando alguien se traga la tecla por el camino', () => {
    const { campo, alCerrar } = montarDialogo()
    tragarEscape(campo)

    escape(campo)
    vi.runAllTimers()

    expect(alCerrar).toHaveBeenCalledOnce()
  })

  /**
   * Si el evento llega solo hasta `document`, PrimeVue ya lo maneja. Meterse ahí
   * produciría dos cierres compitiendo por el mismo Escape.
   */
  it('no hace nada si la tecla llegó a burbujear (ahí ya se encarga PrimeVue)', () => {
    const { campo, alCerrar } = montarDialogo()

    escape(campo)
    vi.runAllTimers()

    expect(alCerrar).not.toHaveBeenCalled()
  })

  it('deja el Escape al desplegable abierto: cierra la lista, no el formulario', () => {
    const { campo, alCerrar } = montarDialogo()
    tragarEscape(campo)
    const overlay = document.createElement('div')
    overlay.className = 'p-select-overlay'
    document.body.appendChild(overlay)

    escape(campo)
    vi.runAllTimers()

    expect(alCerrar).not.toHaveBeenCalled()
  })

  /** `:closable="false"` significa que ahora no se puede salir. También con teclado. */
  it('respeta a los diálogos sin botón de cerrar', () => {
    const { campo, dialogo } = montarDialogo({ conBotonCerrar: false })
    tragarEscape(campo)

    escape(campo)
    vi.runAllTimers()

    expect(dialogo.isConnected).toBe(true)
  })

  it('ignora el Escape que ocurre fuera de un diálogo', () => {
    const { alCerrar } = montarDialogo()
    const suelto = document.createElement('input')
    document.body.appendChild(suelto)
    tragarEscape(suelto)

    escape(suelto)
    vi.runAllTimers()

    expect(alCerrar).not.toHaveBeenCalled()
  })

  it('ignora cualquier otra tecla', () => {
    const { campo, alCerrar } = montarDialogo()
    campo.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true }))
    vi.runAllTimers()

    expect(alCerrar).not.toHaveBeenCalled()
  })
})
