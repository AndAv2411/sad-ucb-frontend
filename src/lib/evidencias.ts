import type { Evidencia } from '@/api/evidencias'
import { MAX_EVIDENCIA_BYTES, MIME_EVIDENCIA, type ContextoEvidencia } from '@/types/domain'
import { formatearBytes } from '@/lib/formato'

/**
 * Solo quien subió un archivo puede borrarlo (pedido del usuario, 2026-09-22).
 *
 * Antes cualquier miembro del proyecto podía borrar lo que hubiera subido otro
 * — el botón de eliminar se mostraba igual para todos. El backend ya lo
 * rechaza con 403 (`ProyectoSecurity.esAutorDeEvidencia`), pero mostrar el
 * botón para después rechazarlo es peor experiencia que no mostrarlo: cada
 * lista de archivos usa esto para decidir si pinta el ícono de borrar.
 *
 * `usuarioId` puede venir `null` mientras el perfil todavía no cargó
 * (`useAuthStore().usuario` arranca en `null`) — en ese instante no se es
 * autor de nada, así que el botón no aparece hasta que se sepa quién sos.
 */
export function esAutorDeEvidencia(
  evidencia: Pick<Evidencia, 'subidoPor'>,
  usuarioId: number | null | undefined,
): boolean {
  return usuarioId != null && evidencia.subidoPor === usuarioId
}

/**
 * Los contextos que manejan sus versiones por su cuenta y no ofrecen «versión nueva» (espejo de
 * `EvidenciaService.SIN_VERSIONES`): la población del muestreo se vuelve a cargar por su flujo, y el
 * MPA ya es una lista de versiones subidas.
 */
const SIN_VERSIONES: ContextoEvidencia[] = ['POBLACION_MUESTREO', 'MPA_BORRADOR', 'MPA_FINAL', 'HALLAZGO']

export function admiteVersiones(contexto: ContextoEvidencia): boolean {
  return !SIN_VERSIONES.includes(contexto)
}

/** El motivo por el que no se puede subir el archivo, o `null` si se puede. Mismas reglas que el backend. */
export function validarArchivoEvidencia(archivo: Pick<File, 'size' | 'type'>): string | null {
  if (archivo.size > MAX_EVIDENCIA_BYTES) {
    return `El archivo pesa ${formatearBytes(archivo.size)}. El máximo es 25 MB.`
  }
  if (archivo.type && !MIME_EVIDENCIA.includes(archivo.type as (typeof MIME_EVIDENCIA)[number])) {
    return 'Formato no permitido. Se aceptan PDF, imágenes, Word y Excel.'
  }
  return null
}

/**
 * La pregunta antes de borrar. Con versiones (2026-09-30) se borra la vigente y la anterior vuelve a
 * serlo: decirlo evita que alguien crea que pierde todo el historial.
 */
export function mensajeBorrarEvidencia(evidencia: Pick<Evidencia, 'nombreArchivo' | 'version'>): string {
  if (evidencia.version > 1) {
    return (
      `¿Eliminar la versión ${evidencia.version} de "${evidencia.nombreArchivo}"? ` +
      `La versión ${evidencia.version - 1} vuelve a quedar vigente.`
    )
  }
  return `¿Eliminar "${evidencia.nombreArchivo}"? No se puede deshacer.`
}
