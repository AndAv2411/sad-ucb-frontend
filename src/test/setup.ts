import { beforeEach, vi } from 'vitest'

/**
 * Configuración común de los tests (vitest.config.ts → setupFiles).
 * jsdom no implementa varias APIs del navegador que la app usa.
 */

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
