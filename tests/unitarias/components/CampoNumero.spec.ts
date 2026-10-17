import { describe, expect, it } from 'vitest'
import { mount } from '@vue/test-utils'
import CampoNumero from '@/components/CampoNumero.vue'

/**
 * El campo numérico de la app (2026-09-24).
 *
 * Lo que fijan estas pruebas es lo que motivó el componente: que un campo
 * numérico **se vea distinto de uno de texto** sin que cada pantalla tenga que
 * acordarse, y que los ajustes que antes estaban copiados en 17 lugares —el
 * locale, el bloqueo del signo menos, los decimales— no se puedan olvidar.
 *
 * La otra mitad de la garantía está en `invariantesDeFormulario.spec.ts`, que
 * vigila que nadie use `InputNumber` por su cuenta y se saltee todo esto.
 */
const montar = (props: Record<string, unknown> = {}) =>
  mount(CampoNumero, { props: { 'input-id': 'campo', ...props } })

const input = (w: ReturnType<typeof montar>) => w.find('input').element as HTMLInputElement

describe('CampoNumero · cómo se distingue de un campo de texto', () => {
  /**
   * La señal principal, y la única que sirve para los importes: la convención
   * contable. En 4.1 hay cuatro montos uno debajo del otro y alineados se
   * comparan de un vistazo.
   */
  it('el número va alineado a la derecha', () => {
    expect(input(montar()).className).toContain('text-right')
  })

  /**
   * Sin cifras tabulares el número "baila" mientras se escribe, porque en la
   * tipografía por defecto los dígitos no tienen todos el mismo ancho.
   */
  it('y con cifras de ancho fijo', () => {
    expect(input(montar()).className).toContain('tabular-nums')
  })

  it('sin unidad no inventa ningún sufijo', async () => {
    const w = montar({ modelValue: 1234.5 })
    await w.vm.$nextTick()

    expect(input(w).value).not.toMatch(/[%h]/)
  })

  it('con unidad la muestra dentro del campo', async () => {
    const w = montar({ modelValue: 5, unidad: 'porcentaje' })
    await w.vm.$nextTick()

    expect(input(w).value).toContain('%')
  })

  it('las horas llevan su propia unidad', async () => {
    const w = montar({ modelValue: 120, unidad: 'horas' })
    await w.vm.$nextTick()

    expect(input(w).value).toMatch(/\bh$/)
  })
})

describe('CampoNumero · lo que ya no se puede olvidar', () => {
  /**
   * El locale del dominio, no el del navegador. Sin esto la pantalla formatea
   * `1.234,50` y el campo espera `1234.50`, un desfase que **no se ve en la
   * máquina donde se desarrolla** porque ahí los dos locales coinciden.
   */
  it('formatea con el locale del dominio, no con el del navegador', async () => {
    const w = montar({ modelValue: 1234.5 })
    await w.vm.$nextTick()

    // es-BO: punto para los miles y coma para los decimales. No se afirman dos
    // decimales fijos: `maxFractionDigits` pone un techo, no un piso, y esa es
    // la misma forma que tenían los 17 campos antes del componente.
    expect(input(w).value).toBe('1.234,5')
  })

  /**
   * Todos los numéricos de la app son cantidades con `.min(0)` en su esquema.
   * Además, en un campo con sufijo un "-" suelto no se puede borrar con
   * Backspace y se le pega lo que se escriba después ("-25 %").
   */
  it('no deja tipear el signo menos', () => {
    const w = montar()
    const evento = new KeyboardEvent('keydown', { key: '-', cancelable: true, bubbles: true })
    w.find('input').element.dispatchEvent(evento)

    expect(evento.defaultPrevented).toBe(true)
  })

  it('salvo que el campo lo permita explícitamente', () => {
    const w = montar({ permitirNegativos: true })
    const evento = new KeyboardEvent('keydown', { key: '-', cancelable: true, bubbles: true })
    w.find('input').element.dispatchEvent(evento)

    expect(evento.defaultPrevented).toBe(false)
  })

  it('dos decimales por defecto, y se pueden cambiar', async () => {
    const dos = montar({ modelValue: 1.239 })
    await dos.vm.$nextTick()
    expect(input(dos).value).toBe('1,24')

    const cuatro = montar({ modelValue: 1.239, maxFractionDigits: 4 })
    await cuatro.vm.$nextTick()
    expect(input(cuatro).value).toBe('1,239')
  })
})

describe('CampoNumero · lo que deja pasar hacia el campo', () => {
  /**
   * `input-id`, `disabled`, `invalid` y compañía llegan por herencia de
   * atributos. Si eso se rompiera, los campos se quedarían sin `<label for>` y
   * sin estado de error, que es exactamente lo que el test de invariantes
   * vigila en cada llamada.
   */
  it('el id llega hasta el input, para que el label lo apunte', () => {
    expect(input(montar({ 'input-id': 'valorBase' })).id).toBe('valorBase')
  })

  it('deshabilitado llega hasta el input', () => {
    expect(input(montar({ disabled: true })).disabled).toBe(true)
  })

  it('el estado de error llega hasta el input', () => {
    expect(input(montar({ invalid: true })).getAttribute('aria-invalid')).toBe('true')
  })

  it('emite el valor hacia arriba al escribir', async () => {
    const w = montar()
    const campo = w.find('input')
    await campo.setValue('250')
    await campo.trigger('blur')

    const emitidos = w.emitted('update:modelValue') ?? []
    expect(emitidos[emitidos.length - 1]).toEqual([250])
  })
})
