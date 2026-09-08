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

/**
 * El carácter que este navegador espera como separador decimal.
 *
 * `InputNumber` de PrimeVue no fija `locale`: usa el del navegador, y con
 * `es-419` o `es-BO` eso significa **coma**. Escribir "87.5" ahí no da 87,5:
 * el punto se descarta como separador de miles y queda 875.
 *
 * Se usa para decirle al usuario qué tecla corresponde, en vez de dejar que lo
 * descubra al ver una nota equivocada. Se lee del mismo `Intl` que usa el
 * componente, así que no pueden discrepar.
 */
export function separadorDecimal(): string {
  return (
    new Intl.NumberFormat().formatToParts(1.5).find((p) => p.type === 'decimal')?.value ?? '.'
  )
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
