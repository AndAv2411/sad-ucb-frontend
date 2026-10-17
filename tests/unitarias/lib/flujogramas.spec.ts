import { describe, expect, it } from 'vitest'
import type { EstadoFlujograma, FlujogramaCiclo } from '@/api/flujogramas'
import { SIN_BLOQUEOS } from '@/lib/cuestionario'
import { bloqueosDeFirmaFlujogramas } from '@/lib/flujogramas'

/** El flujograma de cada ciclo de la 3.2 (V63, P8). */
const ciclo = (cicloNombre: string, estado: EstadoFlujograma): FlujogramaCiclo => ({
  cicloId: cicloNombre.length,
  cicloNombre,
  evidenciaIds: [1],
  estado,
  motivo: estado === 'RECHAZADO' ? 'Incompleto' : null,
  revisadoPor: estado === 'PENDIENTE' ? null : 9,
  revisadoPorNombre: estado === 'PENDIENTE' ? null : 'Bruno',
  revisadoEn: estado === 'PENDIENTE' ? null : '2026-10-15T15:00:00Z',
})

describe('bloqueos de las firmas de la 3.2', () => {
  it('sin flujogramas, o todos aprobados, no bloquea nada', () => {
    expect(bloqueosDeFirmaFlujogramas([])).toEqual(SIN_BLOQUEOS)
    expect(bloqueosDeFirmaFlujogramas([ciclo('Ventas', 'APROBADO')])).toEqual(SIN_BLOQUEOS)
  })

  it('los pendientes dejan preparar, pero no revisar ni aprobar', () => {
    const b = bloqueosDeFirmaFlujogramas([ciclo('Ventas', 'PENDIENTE'), ciclo('Compras', 'APROBADO')])
    expect(b.preparar).toBeNull()
    expect(b.revisar).toBe('Queda 1 flujograma sin aprobar (Ventas).')
    expect(b.aprobar).toBe(b.revisar)
  })

  it('los rechazados bloquean las tres, con los nombres de los ciclos', () => {
    const b = bloqueosDeFirmaFlujogramas([
      ciclo('Compras', 'RECHAZADO'),
      ciclo('Nómina', 'RECHAZADO'),
      ciclo('Ventas', 'PENDIENTE'),
    ])
    expect(b.preparar).toBe(
      'Los flujogramas de Compras, Nómina están rechazados: corrígelos antes de marcar la sub-fase como preparada.',
    )
    expect(b.revisar).toBe('Quedan 3 flujogramas sin aprobar (Compras, Nómina, Ventas).')
  })

  it('uno solo rechazado, en singular', () => {
    expect(bloqueosDeFirmaFlujogramas([ciclo('Compras', 'RECHAZADO')]).preparar).toBe(
      'El flujograma de Compras está rechazado: corrígelo antes de marcar la sub-fase como preparada.',
    )
  })
})
