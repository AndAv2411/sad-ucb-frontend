import { describe, expect, it, vi } from 'vitest'
import { queryClient } from '@/lib/query'

/**
 * Guardar contenido de una sub-fase cambia su estado en el servidor ("Por iniciar" → "En proceso", V41) sin que el
 * composable que guardó lo sepa. Por eso **cualquier** guardado exitoso vuelve a pedir los estados de las sub-fases y
 * de los proyectos: si no, el encabezado seguiría diciendo "Por iniciar" hasta recargar.
 */
describe('lib/query', () => {
  it('después de cualquier guardado, invalida los estados de sub-fases, proyectos y panel', async () => {
    const invalidar = vi.spyOn(queryClient, 'invalidateQueries')
    const guardado = queryClient.getMutationCache().build(queryClient, {
      mutationFn: async () => 'ok',
    })

    await guardado.execute(undefined)

    const claves = invalidar.mock.calls.map(([filtros]) =>
      typeof filtros === 'function' ? undefined : filtros?.queryKey,
    )
    expect(claves).toEqual(expect.arrayContaining([['fases'], ['proyectos'], ['dashboard']]))
    invalidar.mockRestore()
  })

  it('un guardado que falla no invalida nada', async () => {
    const invalidar = vi.spyOn(queryClient, 'invalidateQueries')
    const guardado = queryClient.getMutationCache().build(queryClient, {
      mutationFn: async () => {
        throw new Error('409')
      },
    })

    await expect(guardado.execute(undefined)).rejects.toThrow('409')

    expect(invalidar).not.toHaveBeenCalled()
    invalidar.mockRestore()
  })
})
