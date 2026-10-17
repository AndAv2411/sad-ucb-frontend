import { describe, expect, it } from 'vitest'
import { flushPromises, mount } from '@vue/test-utils'
import PrimeVue from 'primevue/config'
import Select from 'primevue/select'
import EditorFiltrosPoblacion from '@/components/fase/EditorFiltrosPoblacion.vue'
import CampoNumero from '@/components/CampoNumero.vue'
import type { ColumnaFiltrable } from '@/lib/filtrosPoblacion'
import type { FiltroColumna } from '@/api/muestreo'

/**
 * El editor de los filtros por columna de la población (2026-10-02, B6): filas de columna, condición y valor, que se
 * aplican juntas; las condiciones dependen del tipo de la columna.
 */
const COLUMNAS: ColumnaFiltrable[] = [
  { clave: 'posicion', titulo: 'N° de registro', numerica: true },
  { clave: 'c1', titulo: 'Descripción', numerica: false },
  { clave: 'c5', titulo: 'Valor total', numerica: true },
]

function montar(filtros: FiltroColumna[] = []) {
  return mount(EditorFiltrosPoblacion, {
    props: { columnas: COLUMNAS, filtros },
    global: { plugins: [PrimeVue], directives: { tooltip: {} } },
  })
}

/** Elige la columna de una fila como lo haría el usuario: el `Select` avisa el valor y el cambio. */
async function elegirColumna(w: ReturnType<typeof montar>, fila: number, clave: string) {
  const select = w.findAll('[data-testid="fila-filtro"]')[fila]!.findAllComponents(Select)[0]!
  select.vm.$emit('update:modelValue', clave)
  select.vm.$emit('change', { value: clave })
  await flushPromises()
}

describe('EditorFiltrosPoblacion', () => {
  it('una columna numérica pide un número y arranca en «mayor o igual»', async () => {
    const w = montar()
    await elegirColumna(w, 0, 'c5')
    const fila = w.find('[data-testid="fila-filtro"]')
    expect(fila.findComponent(CampoNumero).exists()).toBe(true)

    fila.findComponent(CampoNumero).vm.$emit('update:modelValue', 10000)
    await w.find('[data-testid="aplicar-filtros"]').trigger('click')
    expect(w.emitted('aplicar')?.[0]).toEqual([[{ columna: 'c5', modo: 'MAYOR_O_IGUAL', valor: '10000' }]])
  })

  it('una de texto pide texto y arranca en «contiene»', async () => {
    const w = montar()
    await elegirColumna(w, 0, 'c1')
    await w.find('[data-testid="fila-filtro"] input[aria-label="Valor"]').setValue('  tornillo ')
    await w.find('[data-testid="aplicar-filtros"]').trigger('click')
    expect(w.emitted('aplicar')?.[0]).toEqual([[{ columna: 'c1', modo: 'CONTIENE', valor: 'tornillo' }]])
  })

  /** Una fila a medio llenar no se aplica en silencio: se avisa, y no se emite nada. */
  it('una fila incompleta no se aplica y lo dice', async () => {
    const w = montar()
    await elegirColumna(w, 0, 'c1')
    await w.find('[data-testid="aplicar-filtros"]').trigger('click')
    expect(w.emitted('aplicar')).toBeUndefined()
    expect(w.find('[data-testid="error-filtros"]').text()).toContain('Completa')
  })

  it('arranca de los filtros aplicados, y quitar todas las filas aplica «sin filtros»', async () => {
    const w = montar([
      { columna: 'c5', modo: 'MAYOR_O_IGUAL', valor: '100' },
      { columna: 'c5', modo: 'MENOR_O_IGUAL', valor: '500' },
    ])
    expect(w.findAll('[data-testid="fila-filtro"]')).toHaveLength(2)

    for (const boton of w.findAll('button[aria-label="Quitar esta condición"]')) await boton.trigger('click')
    await w.find('[data-testid="aplicar-filtros"]').trigger('click')
    expect(w.emitted('aplicar')?.[0]).toEqual([[]])
  })

  it('agrega filas hasta el tope', async () => {
    const w = montar()
    const agregar = w.find('[data-testid="agregar-condicion"]')
    for (let i = 0; i < 12; i++) await agregar.trigger('click')
    expect(w.findAll('[data-testid="fila-filtro"]')).toHaveLength(10)
  })
})
