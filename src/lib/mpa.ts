/**
 * Texto de la confirmación al marcar la 5.2 como preparada.
 *
 * Preparar es lo que bloquea el MPA (decisión del usuario, 2026-09-16: antes lo
 * bloqueaba subir el archivo, y un documento equivocado quedaba como el final).
 * Es la última oportunidad de ver qué se entrega, así que el aviso nombra los
 * archivos en vez de hablar de "la versión final" en abstracto.
 */
export interface ConfirmacionPreparar {
  titulo: string
  mensaje: string
}

const DESBLOQUEO = 'Solo se desbloquea si un revisor observa la sub-fase.'

export function confirmacionPrepararMpa(nombresVersiones: readonly string[]): ConfirmacionPreparar {
  const n = nombresVersiones.length
  if (n === 0) {
    return {
      titulo: '¿Marcar preparada sin versión final?',
      mensaje:
        'Todavía no se subió ninguna versión final del MPA. Si la marcas como preparada, el MPA ' +
        `queda bloqueado sin documento y ya no se podrá subir. ${DESBLOQUEO}`,
    }
  }
  if (n === 1) {
    return {
      titulo: 'Marcar preparada y bloquear el MPA',
      mensaje:
        `El MPA quedará bloqueado con la versión final "${nombresVersiones[0]}": ya no se podrá ` +
        `borrar ni subir otra. Revisa que sea el documento correcto. ${DESBLOQUEO}`,
    }
  }
  return {
    titulo: 'Marcar preparada y bloquear el MPA',
    mensaje:
      `El MPA quedará bloqueado con las ${n} versiones subidas (${nombresVersiones.map((v) => `"${v}"`).join(', ')}): ` +
      `ya no se podrá borrar ninguna ni subir otra. Si alguna sobra, bórrala antes. ${DESBLOQUEO}`,
  }
}
