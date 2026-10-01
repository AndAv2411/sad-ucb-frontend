import { MutationCache, QueryClient, type VueQueryPluginOptions } from '@tanstack/vue-query'
import { AxiosError } from 'axios'

/**
 * Configuración de TanStack Query para toda la app.
 *
 * - No reintentar errores 4xx (son del cliente: 401, 403, 404, 409, 422...).
 * - Sí reintentar una vez ante errores de red / 5xx.
 * - `staleTime` moderado: los datos de auditoría no cambian cada segundo.
 */
export const queryClient: QueryClient = new QueryClient({
  /**
   * Después de **cualquier** guardado, se vuelven a pedir los estados de las sub-fases y de los proyectos.
   *
   * Desde el 2026-09-30 (V41) guardar contenido cambia el estado de la sub-fase en el servidor: la primera vez pasa de
   * "Por iniciar" a "En proceso", y eso cambia también el del proyecto. Lo hace el backend dentro del mismo guardado,
   * así que ningún composable de contenido (materialidad, riesgos, muestreo, archivos…) se entera. En vez de agregar la
   * misma invalidación en cada uno —y olvidarla en el próximo—, se hace acá una sola vez. Solo marca esas consultas
   * como viejas: se vuelven a pedir las que están en pantalla (el encabezado de la sub-fase), las demás al volver.
   */
  mutationCache: new MutationCache({
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['fases'] })
      void queryClient.invalidateQueries({ queryKey: ['proyectos'] })
      void queryClient.invalidateQueries({ queryKey: ['dashboard'] })
    },
  }),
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
