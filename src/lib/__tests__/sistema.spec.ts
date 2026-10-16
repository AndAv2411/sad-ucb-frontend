import { describe, expect, it } from 'vitest'
import { AxiosError } from 'axios'
import { debeReportarse, FiltroDeReportes, mensajeDe, rutaSegura, tiempoDesde } from '@/lib/sistema'

/** «Estado del sistema» (V66): qué errores del navegador se reportan, y cómo. */
describe('lib/sistema', () => {
  it('la ruta va sin query string ni hash: los enlaces de invitación o contraseña pueden llevar tokens', () => {
    expect(rutaSegura('/definir-password?token=abc')).toBe('/definir-password')
    expect(rutaSegura('/proyectos/5#hallazgos')).toBe('/proyectos/5')
    expect(rutaSegura('/proyectos/5')).toBe('/proyectos/5')
  })

  it('no reporta los errores de la API (el backend ya registra los suyos) ni el ruido de los navegadores', () => {
    expect(debeReportarse(new AxiosError('Request failed'))).toBe(false)
    expect(debeReportarse(new Error('ResizeObserver loop completed with undelivered notifications.'))).toBe(false)
    expect(debeReportarse('Script error.')).toBe(false)
    expect(debeReportarse(new TypeError('x is undefined'), 'chrome-extension://abc/contenido.js')).toBe(false)
    expect(debeReportarse(new TypeError("Cannot read properties of undefined (reading 'id')"))).toBe(true)
  })

  it('el mensaje dice el tipo de error', () => {
    expect(mensajeDe(new TypeError('x is undefined'))).toBe('TypeError: x is undefined')
    expect(mensajeDe('algo')).toBe('algo')
    expect(mensajeDe({ codigo: 1 })).toBe('{"codigo":1}')
  })

  it('no repite el mismo error en la misma pantalla y corta en un tope por sesión', () => {
    const filtro = new FiltroDeReportes(3)
    expect(filtro.admite('TypeError: a', '/x')).toBe(true)
    expect(filtro.admite('TypeError: a', '/x')).toBe(false)
    expect(filtro.admite('TypeError: a', '/y')).toBe(true)
    expect(filtro.admite('TypeError: b', '/x')).toBe(true)
    expect(filtro.admite('TypeError: c', '/x')).toBe(false)
  })

  it('cuánto hace, para «En marcha desde»', () => {
    const ahora = new Date('2026-10-16T15:00:00Z')
    expect(tiempoDesde('2026-10-16T14:55:00Z', ahora)).toBe('hace 5 min')
    expect(tiempoDesde('2026-10-16T11:40:00Z', ahora)).toBe('hace 3 h 20 min')
    expect(tiempoDesde('2026-10-14T13:00:00Z', ahora)).toBe('hace 2 d 2 h')
    expect(tiempoDesde('no es fecha', ahora)).toBe('—')
  })
})
