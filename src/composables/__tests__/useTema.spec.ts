import { beforeEach, describe, expect, it, vi } from 'vitest'
import { nextTick } from 'vue'

// El composable tiene estado a nivel de módulo → se reimporta en cada test.
async function cargar() {
  vi.resetModules()
  return import('@/composables/useTema')
}

beforeEach(() => {
  localStorage.clear()
  document.documentElement.className = ''
})

describe('composables/useTema', () => {
  it('sin preferencia guardada arranca en claro (matchMedia mockeado a false)', async () => {
    const { useTema } = await cargar()
    expect(useTema().tema.value).toBe('claro')
  })

  it('respeta la preferencia guardada en localStorage', async () => {
    localStorage.setItem('sad_ucb.tema', 'oscuro')
    const { useTema } = await cargar()
    expect(useTema().tema.value).toBe('oscuro')
  })

  it('aplicarTemaGuardado agrega la clase .app-dark cuando corresponde', async () => {
    localStorage.setItem('sad_ucb.tema', 'oscuro')
    const { aplicarTemaGuardado } = await cargar()
    aplicarTemaGuardado()
    expect(document.documentElement.classList.contains('app-dark')).toBe(true)
  })

  it('alternar cambia el tema, la clase del <html> y lo persiste', async () => {
    const { useTema } = await cargar()
    const { alternar, tema } = useTema()

    alternar()
    await nextTick()

    expect(tema.value).toBe('oscuro')
    expect(document.documentElement.classList.contains('app-dark')).toBe(true)
    expect(localStorage.getItem('sad_ucb.tema')).toBe('oscuro')

    alternar()
    await nextTick()

    expect(tema.value).toBe('claro')
    expect(document.documentElement.classList.contains('app-dark')).toBe(false)
    expect(localStorage.getItem('sad_ucb.tema')).toBe('claro')
  })
})
