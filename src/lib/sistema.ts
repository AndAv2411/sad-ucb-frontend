import type { EstadoServicio, OrigenRegistro } from '@/api/sistema'

/**
 * «Estado del sistema» (backend V66): cómo se nombra cada cosa en la pantalla, y qué errores del navegador vale la
 * pena reportar.
 */

/** En palabras y con ícono, no solo en color. */
export const ESTADO_SERVICIO: Record<EstadoServicio, { texto: string; icono: string; severidad: string }> = {
  FUNCIONANDO: { texto: 'Funcionando', icono: 'pi pi-check-circle', severidad: 'success' },
  SIN_RESPUESTA: { texto: 'Sin respuesta', icono: 'pi pi-times-circle', severidad: 'danger' },
  APAGADA: { texto: 'Apagada', icono: 'pi pi-power-off', severidad: 'secondary' },
}

export const ORIGEN_REGISTRO: Record<OrigenRegistro, { texto: string; icono: string }> = {
  BACKEND: { texto: 'Backend', icono: 'pi pi-server' },
  FRONTEND: { texto: 'Navegador', icono: 'pi pi-desktop' },
  IA: { texto: 'IA', icono: 'pi pi-sparkles' },
}

/** Una ruta sin query string ni hash: los enlaces de invitación o de contraseña pueden llevar tokens. */
export function rutaSegura(ruta: string): string {
  const corte = ruta.search(/[?#]/)
  return corte < 0 ? ruta : ruta.slice(0, corte)
}

/**
 * ¿Vale la pena reportar este error? No los que no son del sistema ni los que ya registra el backend:
 * - los errores de la API (los 500 ya quedan registrados en el backend con su referencia; los 4xx son del pedido);
 * - el ruido conocido de los navegadores (`ResizeObserver loop…`, `Script error.` de scripts de otro origen);
 * - lo que viene de extensiones del navegador.
 */
export function debeReportarse(error: unknown, origenDelScript?: string | null): boolean {
  if (error && typeof error === 'object' && 'isAxiosError' in error && (error as { isAxiosError: unknown }).isAxiosError)
    return false
  const crudo = error instanceof Error ? error.message : typeof error === 'string' ? error : mensajeDe(error)
  if (crudo.startsWith('ResizeObserver loop') || crudo === 'Script error.' || crudo.trim() === '') return false
  const pila = error instanceof Error ? (error.stack ?? '') : ''
  return ![origenDelScript ?? '', pila].some((t) => /^(chrome|moz|safari)-extension:|^extension:/m.test(t))
}

export function mensajeDe(error: unknown): string {
  if (error instanceof Error) return `${error.name}: ${error.message}`
  if (typeof error === 'string') return error
  try {
    return JSON.stringify(error) ?? String(error)
  } catch {
    return String(error)
  }
}

/**
 * Quién reporta: no repite el mismo error en la misma pantalla y corta en un tope por sesión, para que un error en un
 * bucle (un `watch` que falla en cada cambio) no mande cientos de reportes. El backend tiene además su propio tope.
 */
export class FiltroDeReportes {
  private readonly vistos = new Set<string>()
  private enviados = 0

  constructor(private readonly tope = 20) {}

  admite(mensaje: string, ruta: string): boolean {
    const clave = `${mensaje}|${ruta}`
    if (this.enviados >= this.tope || this.vistos.has(clave)) return false
    this.vistos.add(clave)
    this.enviados++
    return true
  }
}

/** «hace 3 h 20 min» desde un instante ISO, para «En marcha desde». */
export function tiempoDesde(iso: string, ahora: Date = new Date()): string {
  const ms = ahora.getTime() - new Date(iso).getTime()
  if (!Number.isFinite(ms) || ms < 0) return '—'
  const min = Math.floor(ms / 60_000)
  const dias = Math.floor(min / 1440)
  const horas = Math.floor((min % 1440) / 60)
  const minutos = min % 60
  if (dias) return `hace ${dias} d ${horas} h`
  if (horas) return `hace ${horas} h ${minutos} min`
  return `hace ${minutos} min`
}
