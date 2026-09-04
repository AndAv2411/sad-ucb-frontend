import { ref, watch } from 'vue'

/**
 * Modo claro/oscuro. Aplica la clase `.app-dark` en <html> (configurada como
 * `darkModeSelector` en `main.ts`). Persiste la preferencia en localStorage;
 * si no hay ninguna, sigue la del sistema.
 */

type Tema = 'claro' | 'oscuro'
const CLAVE = 'sad_ucb.tema'

function leerGuardado(): Tema | null {
  const v = localStorage.getItem(CLAVE)
  return v === 'claro' || v === 'oscuro' ? v : null
}

function prefiereSistemaOscuro(): boolean {
  return window.matchMedia?.('(prefers-color-scheme: dark)').matches ?? false
}

function aplicar(tema: Tema): void {
  document.documentElement.classList.toggle('app-dark', tema === 'oscuro')
}

/** Se llama una vez en `main.ts`, antes de montar, para evitar el flash. */
export function aplicarTemaGuardado(): void {
  aplicar(leerGuardado() ?? (prefiereSistemaOscuro() ? 'oscuro' : 'claro'))
}

const tema = ref<Tema>(leerGuardado() ?? (prefiereSistemaOscuro() ? 'oscuro' : 'claro'))

watch(tema, (t) => {
  aplicar(t)
  localStorage.setItem(CLAVE, t)
})

export function useTema() {
  return {
    tema,
    esOscuro: () => tema.value === 'oscuro',
    alternar: () => {
      tema.value = tema.value === 'oscuro' ? 'claro' : 'oscuro'
    },
  }
}
