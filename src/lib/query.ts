import { QueryClient, type VueQueryPluginOptions } from '@tanstack/vue-query'
import { AxiosError } from 'axios'

/**
 * Configuración de TanStack Query para toda la app.
 *
 * - No reintentar errores 4xx (son del cliente: 401, 403, 404, 409, 422...).
 * - Sí reintentar una vez ante errores de red / 5xx.
 * - `staleTime` moderado: los datos de auditoría no cambian cada segundo.
 */
export const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 30_000,
      retry: (fallo, error) => {
        const status = error instanceof AxiosError ? error.response?.status : undefined
        if (status && status >= 400 && status < 500) return false
        return fallo < 1
      },
      refetchOnWindowFocus: false,
    },
    mutations: {
      retry: false,
    },
  },
})

export const vueQueryOptions: VueQueryPluginOptions = { queryClient }
