import { beforeEach, describe, expect, it, vi } from 'vitest'
import { nextTick } from 'vue'

/**
 * Modo claro / oscuro.
 *
 * El tema no es solo una clase CSS: PrimeVue está configurado con
 * `darkModeSelector: '.app-dark'` y Tailwind con un `@custom-variant dark` que
 * apunta a esa misma clase. O sea que `.app-dark` en el `<html>` es lo que
 * conmuta el tema de TODA la app — componentes y utilidades por igual.
 */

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
  /**
   * Sin nada guardado se cae a la preferencia del sistema operativo. En los
   * tests `matchMedia` está mockeado a `matches: false` (ver `test/setup.ts`),
   * así que el resultado esperado es claro.
   */
  it('sin preferencia guardada arranca en claro (matchMedia mockeado a false)', async () => {
    const { useTema } = await cargar()
    expect(useTema().tema.value).toBe('claro')
  })

  /** La elección explícita del usuario gana sobre la preferencia del sistema. */
  it('respeta la preferencia guardada en localStorage', async () => {
    localStorage.setItem('sad_ucb.tema', 'oscuro')
    const { useTema } = await cargar()
    expect(useTema().tema.value).toBe('oscuro')
  })

  /**
   * `aplicarTemaGuardado()` se llama en `main.ts` ANTES de montar la app,
   * justamente para que no haya un destello blanco al cargar con tema oscuro.
   * Por eso es una función suelta y no parte del composable.
   */
  it('aplicarTemaGuardado agrega la clase .app-dark cuando corresponde', async () => {
    localStorage.setItem('sad_ucb.tema', 'oscuro')
    const { aplicarTemaGuardado } = await cargar()
    aplicarTemaGuardado()
    expect(document.documentElement.classList.contains('app-dark')).toBe(true)
  })

  /**
   * El toggle completo, ida y vuelta. Verifica las tres cosas que tienen que
   * moverse juntas: el estado reactivo, la clase del `<html>` (lo que ve el
   * CSS) y `localStorage` (lo que sobrevive a la recarga). Si alguna se
   * desincroniza, el tema "salta" al recargar o el botón deja de responder.
   */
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
