import { afterEach, describe, expect, it, vi } from 'vitest'
import { effectScope } from 'vue'
import { useHoy } from '@/composables/useHoy'

/** «Hoy» que cambia solo a la medianoche (revisión de código, 2026-10-06): «Vence hoy» no queda viejo de un día a otro. */
afterEach(() => vi.useRealTimers())

describe('useHoy', () => {
  it('pasa al día siguiente después de la medianoche, y se vuelve a programar', () => {
    vi.useFakeTimers()
    vi.setSystemTime(new Date(2026, 9, 6, 23, 59, 0))
    const alcance = effectScope()
    const hoy = alcance.run(() => useHoy())!
    expect(hoy.value).toEqual(new Date(2026, 9, 6))

    vi.advanceTimersByTime(2 * 60 * 1000)
    expect(hoy.value).toEqual(new Date(2026, 9, 7))

    vi.advanceTimersByTime(24 * 60 * 60 * 1000)
    expect(hoy.value).toEqual(new Date(2026, 9, 8))
    alcance.stop()
  })

  it('al desmontar deja de programarse', () => {
    vi.useFakeTimers()
    vi.setSystemTime(new Date(2026, 9, 6, 23, 59, 0))
    const alcance = effectScope()
    const hoy = alcance.run(() => useHoy())!
    alcance.stop()
    vi.advanceTimersByTime(2 * 60 * 1000)
    expect(hoy.value).toEqual(new Date(2026, 9, 6))
  })
})
