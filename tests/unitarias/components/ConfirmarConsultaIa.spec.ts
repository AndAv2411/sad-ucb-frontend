import { describe, expect, it } from 'vitest'
import { mount } from '@vue/test-utils'
import ConfirmarConsultaIa from '@/components/fase/ConfirmarConsultaIa.vue'

/**
 * La confirmación antes de consultar a la IA (pedido del autor, 2026-11-30): dice qué hará la IA y cuánto cuesta la
 * consulta en las del proyecto, y consulta recién al confirmar.
 */
const montar = (props: Record<string, unknown>) =>
  mount(ConfirmarConsultaIa, { props: { tarea: 'proponer riesgos', agotadas: false, ...props } })

describe('ConfirmarConsultaIa', () => {
  it('dice qué hará la IA y cuántas consultas le quedan al proyecto', () => {
    const w = montar({ uso: { usadas: 4, limite: 10, restantes: 6 } })
    expect(w.text()).toContain('La IA va a proponer riesgos.')
    expect(w.find('[data-testid="costo-consulta"]').text()).toContain(
      'Esta consulta usa 1 de las 6 consultas que le quedan a este proyecto (de 10).',
    )
    expect(w.find('[data-testid="costo-consulta"]').text()).toContain('Si falla, no se descuenta.')
  })

  it('con una sola, dice que es la última; sin límite, lo dice', () => {
    expect(montar({ uso: { usadas: 9, limite: 10, restantes: 1 } }).find('[data-testid="costo-consulta"]').text()).toContain(
      'Es la última consulta que le queda a este proyecto (de 10).',
    )
    expect(montar({ uso: { usadas: 3, limite: 0, restantes: 0 } }).find('[data-testid="costo-consulta"]').text()).toBe(
      'Este proyecto no tiene un límite de consultas a la IA.',
    )
  })

  it('sin consultas no deja confirmar', () => {
    const w = montar({ uso: { usadas: 10, limite: 10, restantes: 0 }, agotadas: true })
    expect(w.find('[data-testid="sin-consultas"]').text()).toContain('ya usó sus 10 consultas a la IA')
    expect(w.find('[data-testid="confirmar-consulta"]').attributes('disabled')).toBeDefined()
  })

  it('confirma o, si ya hay sugerencias, cancela', async () => {
    const w = montar({ uso: undefined, nueva: true })
    expect(w.text()).toContain('se reemplazan por las nuevas')
    await w.find('[data-testid="confirmar-consulta"]').trigger('click')
    await w.find('[data-testid="cancelar-consulta"]').trigger('click')
    expect(w.emitted('consultar')).toHaveLength(1)
    expect(w.emitted('cancelar')).toHaveLength(1)
    expect(montar({}).find('[data-testid="cancelar-consulta"]').exists()).toBe(false)
  })
})
