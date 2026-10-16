import type { EstadoFlujograma, FlujogramaCiclo } from '@/api/flujogramas'
import { SIN_BLOQUEOS, type BloqueosDeFirma } from '@/lib/cuestionario'

/**
 * El flujograma de cada ciclo de la 3.2 (backend V63, pedido P8 de la presentación del 2026-10-13), del lado de la
 * pantalla. El estado lo decide el servidor; acá, cómo se nombra y qué firmas deja.
 */

/** En palabras y con ícono, no solo en color. */
export const ESTADO_FLUJOGRAMA: Record<EstadoFlujograma, { texto: string; icono: string; severidad: string }> = {
  PENDIENTE: { texto: 'Pendiente de revisión', icono: 'pi pi-clock', severidad: 'secondary' },
  APROBADO: { texto: 'Flujograma aprobado', icono: 'pi pi-check-circle', severidad: 'success' },
  RECHAZADO: { texto: 'Flujograma rechazado', icono: 'pi pi-times-circle', severidad: 'danger' },
}

const nombres = (ciclos: readonly FlujogramaCiclo[]) => ciclos.map((c) => c.cicloNombre).join(', ')

/**
 * Como las preguntas de la 3.1: «Preparado» no se puede con un flujograma rechazado (hay que corregirlo antes de
 * entregar); «Revisado» y «Aprobado» no se pueden con pendientes o rechazados. Sin flujogramas en los ciclos, nada.
 */
export function bloqueosDeFirmaFlujogramas(ciclos: readonly FlujogramaCiclo[]): BloqueosDeFirma {
  const rechazados = ciclos.filter((c) => c.estado === 'RECHAZADO')
  const sinAprobar = ciclos.filter((c) => c.estado !== 'APROBADO')
  if (!sinAprobar.length) return SIN_BLOQUEOS
  const uno = sinAprobar.length === 1
  const paraRevisar = `${uno ? 'Queda 1 flujograma' : `Quedan ${sinAprobar.length} flujogramas`} sin aprobar (${nombres(sinAprobar)}).`
  return {
    preparar: rechazados.length
      ? `${rechazados.length === 1 ? 'El flujograma de' : 'Los flujogramas de'} ${nombres(rechazados)} ` +
        `${rechazados.length === 1 ? 'está rechazado: corrígelo' : 'están rechazados: corrígelos'} antes de marcar la ` +
        'sub-fase como preparada.'
      : null,
    revisar: paraRevisar,
    aprobar: paraRevisar,
  }
}
