import { describe, expect, it } from 'vitest'
import { filtrarPaginas, moverSeleccion, normalizar, paginasDisponibles } from '@/lib/busquedaRapida'

/** La búsqueda rápida con Ctrl+K (2026-10-02). */
describe('lib/busquedaRapida', () => {
  it('las páginas de administración, solo para el administrador', () => {
    const claves = (admin: boolean) => paginasDisponibles(admin).map((p) => p.clave)
    expect(claves(false)).not.toContain('p-usuarios')
    expect(claves(false)).not.toContain('p-bitacora')
    expect(claves(true)).toContain('p-usuarios')
    expect(claves(true)).toContain('p-bitacora')
  })

  it('busca sin mayúsculas ni tildes, en el nombre y el detalle', () => {
    const paginas = paginasDisponibles(true)
    expect(filtrarPaginas(paginas, 'BITACORA').map((p) => p.clave)).toEqual(['p-bitacora'])
    expect(filtrarPaginas(paginas, 'normativa').map((p) => p.clave)).toEqual(['p-diccionario'])
    expect(filtrarPaginas(paginas, '  ')).toHaveLength(paginas.length)
    expect(filtrarPaginas(paginas, 'xyz')).toEqual([])
    expect(normalizar(' Auditoría ')).toBe('auditoria')
  })

  it('las flechas dan la vuelta en las dos puntas', () => {
    expect(moverSeleccion(0, 1, 3)).toBe(1)
    expect(moverSeleccion(2, 1, 3)).toBe(0)
    expect(moverSeleccion(0, -1, 3)).toBe(2)
    expect(moverSeleccion(-1, 1, 3)).toBe(0)
    expect(moverSeleccion(0, 1, 0)).toBe(-1)
  })
})
