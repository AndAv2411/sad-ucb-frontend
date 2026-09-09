/**
 * Hace que **Escape cierre el diálogo también cuando el foco está en un
 * `Select`** de PrimeVue.
 *
 * El problema, medido el 2026-09-09: `Dialog` escucha el Escape en `document`,
 * en fase de burbuja. `Select` lo detiene antes —**incluso con su desplegable
 * cerrado**—, así que el evento llega a `document` en captura y ahí muere. El
 * resultado es que quien tabula hasta un desplegable dentro de un diálogo se
 * queda sin poder cerrarlo con el teclado. Afecta a casi todos los diálogos de
 * la aplicación, porque casi todos tienen un `Select`.
 *
 * Se corrige desde fuera y no tocando los doce diálogos uno por uno, porque el
 * defecto no es de ellos.
 *
 * El remedio actúa **solo cuando la tecla se tragó de verdad**: se anota si el
 * Escape llegó a burbujear hasta `document` y, si no llegó, recién ahí se
 * cierra. Así el camino normal lo sigue manejando PrimeVue y no hay dos cierres
 * compitiendo.
 *
 * Dos casos en los que a propósito no hace nada:
 *
 * - **Hay un desplegable abierto.** Ahí el Escape es suyo: cierra la lista, no
 *   el diálogo. Sería muy molesto perder el formulario entero por cancelar un
 *   desplegable.
 * - **El diálogo no tiene botón de cerrar** (`:closable="false"`, como el de
 *   borrar proyecto mientras la petición está en curso). Si no se puede cerrar
 *   con el ratón, tampoco debería poder con Escape.
 */

/** Capas flotantes que se cierran solas con Escape y tienen prioridad. */
const CAPAS_ENCIMA = [
  '.p-select-overlay',
  '.p-multiselect-overlay',
  '.p-autocomplete-overlay',
  '.p-datepicker-panel',
  '.p-cascadeselect-overlay',
  '.p-treeselect-overlay',
  '.p-popover',
].join(', ')

/** Marca de tiempo del último Escape que sí llegó a `document` burbujeando. */
let ultimoQueBurbujeo = -1

function anotarBurbujeo(e: KeyboardEvent): void {
  if (e.key === 'Escape') ultimoQueBurbujeo = e.timeStamp
}

function alPulsarEnCaptura(e: KeyboardEvent): void {
  if (e.key !== 'Escape') return
  if (document.querySelector(CAPAS_ENCIMA)) return

  const objetivo = e.target instanceof Element ? e.target : null
  const dialogo = objetivo?.closest('.p-dialog')
  if (!dialogo) return

  const sello = e.timeStamp
  // El reparto del evento es síncrono, así que para cuando corre este `setTimeout`
  // ya se sabe si llegó a burbujear o si alguien lo detuvo por el camino.
  window.setTimeout(() => {
    if (ultimoQueBurbujeo === sello) return
    if (!dialogo.isConnected) return
    dialogo.querySelector<HTMLElement>('.p-dialog-close-button')?.click()
  }, 0)
}

/** Instala los dos escuchas. Devuelve la función para desinstalarlos. */
export function instalarEscapeEnDialogos(): () => void {
  document.addEventListener('keydown', alPulsarEnCaptura, true)
  document.addEventListener('keydown', anotarBurbujeo, false)
  return () => {
    document.removeEventListener('keydown', alPulsarEnCaptura, true)
    document.removeEventListener('keydown', anotarBurbujeo, false)
  }
}
