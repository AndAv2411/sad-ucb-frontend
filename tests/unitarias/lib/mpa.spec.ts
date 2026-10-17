import { describe, expect, it } from 'vitest'
import { confirmacionPrepararMpa } from '@/lib/mpa'

/**
 * La confirmación de "Marcar preparada" en la 5.2 es la última oportunidad de
 * ver qué documento se entrega (pedido del usuario, 2026-09-16).
 */
describe('confirmacionPrepararMpa', () => {
  it('sin versiones avisa que se bloquea sin documento', () => {
    const c = confirmacionPrepararMpa([])
    expect(c.titulo).toMatch(/sin versión final/)
    expect(c.mensaje).toMatch(/ninguna versión final/)
  })

  it('con una versión la nombra y pide revisar que sea la correcta', () => {
    const c = confirmacionPrepararMpa(['mpa-firmado.docx'])
    expect(c.mensaje).toContain('"mpa-firmado.docx"')
    expect(c.mensaje).toMatch(/Revisa que sea el documento correcto/)
  })

  it('con varias las nombra todas y sugiere borrar las que sobran', () => {
    const c = confirmacionPrepararMpa(['v1.docx', 'v2.docx'])
    expect(c.mensaje).toContain('2 versiones')
    expect(c.mensaje).toContain('"v1.docx", "v2.docx"')
    expect(c.mensaje).toMatch(/bórrala antes/)
  })

  it('siempre dice cómo se desbloquea', () => {
    for (const versiones of [[], ['a.pdf'], ['a.pdf', 'b.pdf']])
      expect(confirmacionPrepararMpa(versiones).mensaje).toMatch(/un revisor observa la sub-fase/)
  })
})
