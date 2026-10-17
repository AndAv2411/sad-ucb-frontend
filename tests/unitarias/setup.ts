import { beforeEach, vi } from 'vitest'
import { config } from '@vue/test-utils'
import PrimeVue from 'primevue/config'
import ConfirmationService from 'primevue/confirmationservice'
import ToastService from 'primevue/toastservice'
import Tooltip from 'primevue/tooltip'

/**
 * Configuración común de los tests (vitest.config.ts → setupFiles).
 * jsdom no implementa varias APIs del navegador que la app usa.
 */

// Los componentes de PrimeVue leen `$primevue` (config del plugin) al
// renderizar: sin el plugin instalado, montar cualquiera de ellos revienta.
// Se registra global para no repetirlo en cada test de componente.
config.global.plugins = [PrimeVue, ToastService, ConfirmationService]
config.global.directives = { tooltip: Tooltip }

// `useTema` consulta la preferencia del sistema.
if (!window.matchMedia) {
  window.matchMedia = vi.fn<(query: string) => MediaQueryList>().mockImplementation((query) => ({
    matches: false,
    media: query,
    onchange: null,
    addListener: vi.fn<() => void>(),
    removeListener: vi.fn<() => void>(),
    addEventListener: vi.fn<() => void>(),
    removeEventListener: vi.fn<() => void>(),
    dispatchEvent: vi.fn<() => boolean>(),
  })) as typeof window.matchMedia
}

// `descargarArchivo` crea URLs de objeto.
if (!URL.createObjectURL) {
  URL.createObjectURL = vi.fn<() => string>(() => 'blob:mock')
  URL.revokeObjectURL = vi.fn<() => void>()
}

// El `Textarea` con `auto-resize` de PrimeVue observa su propio tamaño, y jsdom
// no trae `ResizeObserver`. Sin este stub, montar cualquier componente que use
// un textarea tira `ReferenceError` antes de renderizar nada. No hace falta que
// haga algo: en jsdom no hay layout que observar.
if (!globalThis.ResizeObserver) {
  globalThis.ResizeObserver = class {
    observe() {}
    unobserve() {}
    disconnect() {}
  } as unknown as typeof ResizeObserver
}

// El `scrollBehavior` del router sube al tope en cada navegación, y jsdom no
// implementa `window.scrollTo`: sin este stub cada test que navega imprime
// "Not implemented: Window's scrollTo() method". No es un fallo, pero llena la
// salida de ruido y ahí es donde se terminan escondiendo los errores de verdad.
window.scrollTo = vi.fn<() => void>()

beforeEach(() => {
  localStorage.clear()
  document.documentElement.className = ''
})
