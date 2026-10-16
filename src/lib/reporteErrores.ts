import type { App } from 'vue'
import { reportarErrorCliente } from '@/api/sistema'
import { debeReportarse, FiltroDeReportes, mensajeDe, rutaSegura } from '@/lib/sistema'

/**
 * Los errores del navegador llegan a «Estado del sistema» (backend V66): los de Vue (`app.config.errorHandler`), los
 * que nadie atrapó (`window.onerror`) y las promesas rechazadas sin `catch`. Solo con sesión, sin repetirse, con tope
 * por sesión y sin query string en la ruta (ver `lib/sistema`). En producción el código está minificado: la traza
 * ayuda a ubicar la pantalla y el tipo de error, no da archivo y línea del fuente.
 *
 * El error se sigue mostrando en la consola como siempre: esto solo agrega el aviso.
 */
export function instalarReporteDeErrores(app: App, filtro = new FiltroDeReportes()) {
  const reportar = (error: unknown, origenDelScript?: string | null) => {
    if (!debeReportarse(error, origenDelScript)) return
    const ruta = rutaSegura(window.location.pathname)
    const mensaje = mensajeDe(error)
    if (!filtro.admite(mensaje, ruta)) return
    void reportarErrorCliente({
      mensaje,
      detalle: error instanceof Error ? (error.stack ?? null) : null,
      ruta,
    })
  }

  const anterior = app.config.errorHandler
  app.config.errorHandler = (error, instancia, info) => {
    reportar(error)
    if (anterior) anterior(error, instancia, info)
    else console.error(error)
  }
  window.addEventListener('error', (evento) => reportar(evento.error ?? evento.message, evento.filename))
  window.addEventListener('unhandledrejection', (evento) => reportar(evento.reason))
}
