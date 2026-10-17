import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { createApp } from 'vue'

/**
 * Los errores del navegador van a «Estado del sistema» (V66): los de Vue y las promesas rechazadas, sin la query string,
 * sin repetirse, y siguen apareciendo en la consola. La API (`reportarErrorCliente`) ya no manda nada sin sesión.
 */
const reportar = vi.fn<(e: { mensaje: string; detalle: string | null; ruta: string }) => Promise<void>>()
vi.mock('@/api/sistema', () => ({ reportarErrorCliente: (e: never) => reportar(e) }))

const { instalarReporteDeErrores } = await import('@/lib/reporteErrores')
const { FiltroDeReportes } = await import('@/lib/sistema')

let consola: ReturnType<typeof vi.spyOn>
beforeEach(() => {
  reportar.mockReset().mockResolvedValue()
  window.history.pushState({}, '', '/proyectos/7?invitacion=secreta#x')
  consola = vi.spyOn(console, 'error').mockImplementation(() => {})
})
afterEach(() => {
  consola.mockRestore()
})

describe('reporte de errores del navegador', () => {
  it('un error de Vue se reporta una vez, sin query string, y sigue en la consola', () => {
    const app = createApp({ render: () => null })
    instalarReporteDeErrores(app, new FiltroDeReportes())
    const error = new TypeError("Cannot read properties of undefined (reading 'id')")
    app.config.errorHandler!(error, null, 'render')
    app.config.errorHandler!(error, null, 'render')

    expect(reportar).toHaveBeenCalledTimes(1)
    expect(reportar).toHaveBeenCalledWith({
      mensaje: "TypeError: Cannot read properties of undefined (reading 'id')",
      detalle: error.stack,
      ruta: '/proyectos/7',
    })
    expect(consola).toHaveBeenCalledWith(error)
  })

  it('una promesa rechazada sin catch también; un error de la API no', () => {
    const app = createApp({ render: () => null })
    instalarReporteDeErrores(app, new FiltroDeReportes())
    const rechazo = new Event('unhandledrejection') as Event & { reason: unknown }
    rechazo.reason = new RangeError('fuera de rango')
    window.dispatchEvent(rechazo)
    expect(reportar).toHaveBeenCalledWith(expect.objectContaining({ mensaje: 'RangeError: fuera de rango' }))

    reportar.mockClear()
    const deLaApi = new Event('unhandledrejection') as Event & { reason: unknown }
    deLaApi.reason = Object.assign(new Error('Request failed with status code 500'), { isAxiosError: true })
    window.dispatchEvent(deLaApi)
    expect(reportar).not.toHaveBeenCalled()
  })
})
