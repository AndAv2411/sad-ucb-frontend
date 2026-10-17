import { describe, expect, it } from 'vitest'
import { mount } from '@vue/test-utils'
import EscaleraUmbrales from '@/components/fase/EscaleraUmbrales.vue'

/**
 * La escalera de umbrales de 4.1 con muchas cuentas (2026-10-05, pedido del autor: «¿qué pasa cuando hay más?»): se ven
 * las cinco específicas de umbral más alto, el resto se despliega, y el tipo encabeza el grupo una sola vez.
 */
const especificas = Array.from({ length: 8 }, (_, i) => ({ cuenta: `Cuenta ${i + 1}`, monto: 100000 - i * 10000 }))
const montar = (lista = especificas) =>
  mount(EscaleraUmbrales, {
    props: { global: 490000, desempeno: 365000, especificas: lista, formato: (v: number) => String(v) },
  })

describe('EscaleraUmbrales', () => {
  it('con más de cinco cuentas, muestra las cinco de umbral más alto y dice cuántas faltan', async () => {
    const w = montar()
    expect(w.findAll('.escalon')).toHaveLength(7)
    const boton = w.find('[data-testid="escalera-ver-todas"]')
    expect(boton.text()).toBe('Ver las 3 cuentas restantes')
    expect(boton.attributes('aria-expanded')).toBe('false')

    await boton.trigger('click')
    expect(w.findAll('.escalon')).toHaveLength(10)
    expect(boton.text()).toBe('Ver menos')
  })

  it('el tipo encabeza cada grupo una sola vez', () => {
    expect(montar().findAll('.escalon-tipo').map((t) => t.text())).toEqual(['Global', 'Desempeño', 'Específica'])
  })

  it('con cinco o menos, sin botón', () => {
    expect(montar(especificas.slice(0, 5)).find('[data-testid="escalera-ver-todas"]').exists()).toBe(false)
  })

  it('con una sola de más, lo dice en singular', () => {
    expect(montar(especificas.slice(0, 6)).find('[data-testid="escalera-ver-todas"]').text()).toBe(
      'Ver la cuenta restante',
    )
  })
})
