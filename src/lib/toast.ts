import type { ToastServiceMethods } from 'primevue/toastservice'

/**
 * Acceso al Toast de PrimeVue desde fuera de un componente (interceptores de
 * axios, stores de Pinia, guards de router). `App.vue` registra la instancia
 * real al montarse con `registrarToast(useToast())`.
 */
let toast: ToastServiceMethods | null = null

export function registrarToast(instancia: ToastServiceMethods): void {
  toast = instancia
}

export function toastError(detail: string, summary = 'Error'): void {
  toast?.add({ severity: 'error', summary, detail, life: 6000 })
}

export function toastExito(detail: string, summary = 'Listo'): void {
  toast?.add({ severity: 'success', summary, detail, life: 3000 })
}

export function toastInfo(detail: string, summary = 'Info'): void {
  toast?.add({ severity: 'info', summary, detail, life: 4000 })
}

export function toastAdvertencia(detail: string, summary = 'Atención'): void {
  toast?.add({ severity: 'warn', summary, detail, life: 5000 })
}
