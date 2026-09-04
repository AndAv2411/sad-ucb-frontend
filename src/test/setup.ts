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

beforeEach(() => {
  localStorage.clear()
  document.documentElement.className = ''
})
