/**
 * Que el navegador no recuerde ni sugiera lo que se escribe en los campos (pedido del autor, 2026-10-02: «no veo
 * necesario que recuerde todos los nombres de empresas introducidos; incluso campos numéricos recuerdan inputs
 * anteriores»).
 *
 * El historial de formularios del navegador sirve para datos personales que se repiten (un correo, una dirección),
 * no para el contenido de una auditoría: razones sociales, montos, objetivos, que además son de clientes ajenos y
 * quedarían guardados en el navegador de quien los cargó. Con `autocomplete="off"`, Chrome, Edge y Firefox ni los
 * sugieren ni los guardan.
 *
 * **Lo que se respeta:** un campo que **declara** su `autocomplete` se deja como está. Así siguen funcionando el
 * correo y las contraseñas del inicio de sesión, del registro y del cambio de contraseña (`email`,
 * `current-password`, `new-password`), donde el navegador y los gestores de contraseñas sí ayudan. Los de tipo
 * `password` nunca se tocan, por si alguno no lo declarara.
 *
 * Se instala una vez para toda la aplicación (como `instalarEscapeEnDialogos`) y marca cada campo **apenas aparece**
 * en la página, antes de cualquier clic o tecla: si se marcara al enfocarlo, el navegador podría alcanzar a mostrar
 * sus sugerencias. Devuelve la función que lo desinstala (para los tests).
 */
const CAMPOS = 'input, textarea'
const TIPOS_QUE_NO = new Set(['password', 'hidden', 'checkbox', 'radio', 'file', 'button', 'submit', 'reset'])

function marcar(campo: Element) {
  if (!(campo instanceof HTMLInputElement || campo instanceof HTMLTextAreaElement)) return
  if (campo.hasAttribute('autocomplete')) return
  if (campo instanceof HTMLInputElement && TIPOS_QUE_NO.has(campo.type)) return
  campo.setAttribute('autocomplete', 'off')
}

function marcarDentro(nodo: Node) {
  if (!(nodo instanceof Element)) return
  if (nodo.matches(CAMPOS)) marcar(nodo)
  nodo.querySelectorAll(CAMPOS).forEach(marcar)
}

export function instalarSinAutocompletado(doc: Document = document): () => void {
  marcarDentro(doc.body)
  const observador = new MutationObserver((cambios) => {
    for (const cambio of cambios) cambio.addedNodes.forEach(marcarDentro)
  })
  observador.observe(doc.body, { childList: true, subtree: true })
  return () => observador.disconnect()
}
