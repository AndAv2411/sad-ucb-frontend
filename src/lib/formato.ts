import { ETIQUETA_MONEDA, type Moneda } from '@/types/domain'

/** "1,2 MB" — tamaños de archivo legibles (base 1024). */
export function formatearBytes(bytes: number | null | undefined): string {
  if (bytes == null || !Number.isFinite(bytes) || bytes < 0) return '—'
  if (bytes < 1024) return `${bytes} B`
  const unidades = ['KB', 'MB', 'GB']
  let valor = bytes / 1024
  let i = 0
  while (valor >= 1024 && i < unidades.length - 1) {
    valor /= 1024
    i++
  }
  return `${valor.toLocaleString('es-BO', { maximumFractionDigits: 1 })} ${unidades[i]}`
}

/** "Bs. 1.234,50". El backend guarda el código de moneda aparte del monto. */
export function formatearMonto(monto: number | null | undefined, moneda?: Moneda): string {
  if (monto == null || !Number.isFinite(monto)) return '—'
  const numero = monto.toLocaleString('es-BO', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })
  return moneda ? `${ETIQUETA_MONEDA[moneda]} ${numero}` : numero
}
