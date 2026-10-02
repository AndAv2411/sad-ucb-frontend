import { MAX_TEXTO_LARGO } from '@/schemas/limites'

/**
 * Contador de caracteres en los textareas (B2 ampliado, 2026-10-02: «textareas más vivos»).
 *
 * Mientras se escribe en un textarea aparece, en su esquina inferior derecha, cuánto lleva y cuánto admite
 * («1.234 / 5.000»); se pone naranja al 90 % y rojo al llegar. Antes el tope recién se descubría al guardar, con un
 * mensaje de error.
 *
 * Se instala una sola vez para toda la aplicación (como `instalarEscapeEnDialogos`) en vez de tocar los veinte
 * textareas uno por uno. El tope sale del `maxlength` del campo si lo tiene (500 en la descripción de un archivo,
 * 2000 en la justificación de una sugerencia de la IA) y, si no, del de los textos libres, `MAX_TEXTO_LARGO`.
 *
 * El contador es un elemento propio, fijo en la pantalla y fuera del árbol de Vue: meter un nodo al lado del
 * textarea, dentro de una plantilla, rompería el parcheo del DOM de Vue. Es solo visual (`aria-hidden`): el tope lo
 * siguen haciendo cumplir el `maxlength` y la validación del formulario, que sí se anuncia.
 *
 * Devuelve la función que lo desinstala (para los tests).
 */
export function instalarContadorEnTextareas(doc: Document = document): () => void {
  const formato = new Intl.NumberFormat('es-BO')
  const contador = doc.createElement('div')
  contador.className = 'contador-texto'
  contador.setAttribute('aria-hidden', 'true')
  contador.dataset.testid = 'contador-texto'
  doc.body.appendChild(contador)

  let actual: HTMLTextAreaElement | null = null
  const observador =
    typeof ResizeObserver === 'undefined' ? null : new ResizeObserver(() => posicionar())

  function maximoDe(t: HTMLTextAreaElement): number {
    const m = Number(t.getAttribute('maxlength'))
    return Number.isFinite(m) && m > 0 ? m : MAX_TEXTO_LARGO
  }

  function posicionar() {
    if (!actual) return
    const r = actual.getBoundingClientRect()
    // Anclado a la esquina inferior derecha; el desplazamiento hacia adentro lo pone el CSS (`translate`).
    contador.style.left = `${r.right}px`
    contador.style.top = `${r.bottom}px`
  }

  function actualizar() {
    if (!actual) return
    const n = actual.value.length
    const maximo = maximoDe(actual)
    contador.textContent = `${formato.format(n)} / ${formato.format(maximo)}`
    const proporcion = n / maximo
    contador.dataset.nivel = proporcion >= 1 ? 'lleno' : proporcion >= 0.9 ? 'cerca' : 'normal'
    posicionar()
  }

  function alEntrar(e: FocusEvent) {
    const t = e.target
    if (!(t instanceof HTMLTextAreaElement) || t.disabled || t.readOnly) return
    actual = t
    observador?.observe(t)
    actualizar()
    contador.classList.add('visible')
  }

  function alSalir(e: FocusEvent) {
    if (e.target !== actual) return
    if (actual) observador?.unobserve(actual)
    actual = null
    contador.classList.remove('visible')
  }

  function alEscribir(e: Event) {
    if (e.target === actual) actualizar()
  }

  doc.addEventListener('focusin', alEntrar)
  doc.addEventListener('focusout', alSalir)
  doc.addEventListener('input', alEscribir)
  // `scroll` no burbujea: en captura llega el de cualquier contenedor, también el de un diálogo.
  const vista = doc.defaultView
  vista?.addEventListener('scroll', posicionar, { capture: true, passive: true })
  vista?.addEventListener('resize', posicionar, { passive: true })

  return () => {
    doc.removeEventListener('focusin', alEntrar)
    doc.removeEventListener('focusout', alSalir)
    doc.removeEventListener('input', alEscribir)
    vista?.removeEventListener('scroll', posicionar, { capture: true })
    vista?.removeEventListener('resize', posicionar)
    observador?.disconnect()
    contador.remove()
  }
}
