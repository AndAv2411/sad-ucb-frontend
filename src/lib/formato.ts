import { ETIQUETA_MONEDA, type Moneda } from '@/types/domain'

/**
 * **El idioma con el que este sistema escribe y lee números.**
 *
 * Está fijo a propósito, y es una sola constante por una razón concreta: hasta
 * el 2026-09-09 la app **mostraba** los montos con `'es-BO'` escrito a mano pero
 * los **leía** con el locale del navegador, porque el `InputNumber` de PrimeVue
 * no declaraba ninguno. En una máquina en español coinciden por casualidad; en
 * una con Windows en inglés la pantalla muestra `Bs. 1.234,50` y el campo de al
 * lado espera `1234.50`. Lectura y escritura discrepaban y nada las mantenía
 * sincronizadas.
 *
 * Se fija al del dominio y no al del navegador porque los montos de una
 * auditoría boliviana son institucionales: deben verse igual en la laptop del
 * estudiante, en la del docente y en la captura que va al documento de tesis.
 *
 * **Todo `InputNumber` de la app debe recibir `:locale="LOCALE_NUMEROS"`.** Sin
 * eso vuelve a leer con el del navegador y el desfase reaparece.
 */
export const LOCALE_NUMEROS = 'es-BO'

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
  return `${valor.toLocaleString(LOCALE_NUMEROS, { maximumFractionDigits: 1 })} ${unidades[i]}`
}

/**
 * El carácter que separa los decimales, según `LOCALE_NUMEROS`.
 *
 * Se usa para decirle al usuario qué tecla corresponde en vez de dejar que lo
 * descubra al ver una nota equivocada: con coma decimal, escribir "87.5"
 * descarta el punto como separador de miles y queda 875.
 *
 * Sale de la **misma** constante que usan los `InputNumber` y los formateadores,
 * así que el cartel no puede contradecir ni a lo que se muestra ni a lo que el
 * campo acepta. Antes lo leía del `Intl` por defecto —el del navegador— que era
 * justamente la mitad que podía desincronizarse.
 */
/**
 * Impide escribir el signo menos en un campo numérico que no admite negativos (2026-09-22).
 *
 * Va en `@keydown` de un `InputNumber`, **en lugar de `:min="0"`**: el proyecto prohíbe `:min`/`:max`
 * en esos campos (guarda en `invariantesDeFormulario.spec.ts`) porque PrimeVue recorta al límite en
 * silencio al perder el foco, y un valor cambiado a escondidas es peor que un error visible. Así,
 * bloquear la tecla evita el negativo al escribirlo, y lo que llegue pegado sigue mostrando el error
 * del esquema en lugar de convertirse en otro número.
 *
 * Además de las reglas del dominio, cumple una necesidad práctica: en un campo con sufijo (" %")
 * un "-" suelto **no se puede borrar con Backspace**, y lo que se escribe después se le pega
 * ("-25 %"). Si el "-" nunca entra, el problema no existe.
 *
 * Cancelar el `keydown` cancela también el `keypress` que PrimeVue usa para insertar el carácter.
 */
export function bloquearSignoMenos(evento: KeyboardEvent): void {
  if (evento.key === '-' || evento.key === 'Subtract') evento.preventDefault()
}

export function separadorDecimal(): string {
  return (
    new Intl.NumberFormat(LOCALE_NUMEROS).formatToParts(1.5).find((p) => p.type === 'decimal')
      ?.value ?? '.'
  )
}

/** "Bs. 1.234,50". El backend guarda el código de moneda aparte del monto. */
export function formatearMonto(monto: number | null | undefined, moneda?: Moneda): string {
  if (monto == null || !Number.isFinite(monto)) return '—'
  const numero = monto.toLocaleString(LOCALE_NUMEROS, {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })
  return moneda ? `${ETIQUETA_MONEDA[moneda]} ${numero}` : numero
}

/**
 * "5 %", "8,33 %": una **fracción** (0,05) como porcentaje, sin ceros de sobra. El backend manda los
 * riesgos en tanto por uno; en pantalla se muestran como porcentaje, igual que en 4.1.
 */
export function formatearFraccionComoPorcentaje(fraccion: number | null | undefined): string {
  if (fraccion == null || !Number.isFinite(fraccion)) return '—'
  const porcentaje = fraccion * 100
  return `${porcentaje.toLocaleString(LOCALE_NUMEROS, { maximumFractionDigits: 2 })} %`
}

/** "3,00": un factor con sus dos decimales, como aparece en las tablas publicadas. */
export function formatearFactor(factor: number | null | undefined): string {
  if (factor == null || !Number.isFinite(factor)) return '—'
  return factor.toLocaleString(LOCALE_NUMEROS, { minimumFractionDigits: 2, maximumFractionDigits: 2 })
}

/**
 * Un tiempo transcurrido, para la espera de la IA (2026-10-02): «42 s» por debajo del minuto y «1:05» desde ahí.
 * Negativo o no numérico cuenta como cero.
 */
export function formatearDuracion(segundos: number): string {
  const s = Number.isFinite(segundos) ? Math.max(0, Math.floor(segundos)) : 0
  if (s < 60) return `${s} s`
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`
}
