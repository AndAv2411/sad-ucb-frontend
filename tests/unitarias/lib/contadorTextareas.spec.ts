import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { instalarContadorEnTextareas } from '@/lib/contadorTextareas'

/** Contador de caracteres de los textareas (B2 ampliado, 2026-10-02). */
let desinstalar: () => void

const contador = () => document.querySelector<HTMLElement>('[data-testid="contador-texto"]')!

function textarea(atributos: Record<string, string> = {}) {
  const t = document.createElement('textarea')
  t.className = 'p-textarea'
  for (const [k, v] of Object.entries(atributos)) t.setAttribute(k, v)
  document.body.appendChild(t)
  return t
}

function escribir(t: HTMLTextAreaElement, valor: string) {
  t.value = valor
  t.dispatchEvent(new Event('input', { bubbles: true }))
}

beforeEach(() => {
  document.body.innerHTML = ''
  desinstalar = instalarContadorEnTextareas()
})
afterEach(() => desinstalar())

describe('contador de caracteres de los textareas', () => {
  it('aparece al entrar con el tope de los textos libres, y sigue lo que se escribe', () => {
    const t = textarea()
    t.focus()
    expect(contador().classList.contains('visible')).toBe(true)
    expect(contador().textContent).toBe('0 / 5.000')

    escribir(t, 'Inflación moderada')
    expect(contador().textContent).toBe('18 / 5.000')
    expect(contador().dataset.nivel).toBe('normal')
  })

  it('usa el maxlength del campo cuando lo tiene', () => {
    const t = textarea({ maxlength: '500' })
    t.focus()
    expect(contador().textContent).toBe('0 / 500')
  })

  it('se pone naranja al 90 % y rojo al llegar al tope', () => {
    const t = textarea({ maxlength: '10' })
    t.focus()
    escribir(t, '123456789')
    expect(contador().dataset.nivel).toBe('cerca')
    escribir(t, '1234567890')
    expect(contador().dataset.nivel).toBe('lleno')
  })

  it('se esconde al salir del campo', () => {
    const t = textarea()
    t.focus()
    t.blur()
    expect(contador().classList.contains('visible')).toBe(false)
  })

  it('no aparece en un campo de solo lectura ni en un input', () => {
    const t = textarea()
    t.disabled = true
    t.focus()
    expect(contador().classList.contains('visible')).toBe(false)

    const input = document.createElement('input')
    document.body.appendChild(input)
    input.focus()
    expect(contador().classList.contains('visible')).toBe(false)
  })

  /** Es una ayuda visual: el tope lo anuncia la validación del formulario, no cada tecla. */
  it('no lo lee el lector de pantalla', () => {
    expect(contador().getAttribute('aria-hidden')).toBe('true')
  })

  it('desinstalado, se va del documento', () => {
    desinstalar()
    expect(document.querySelector('[data-testid="contador-texto"]')).toBeNull()
    desinstalar = () => {}
  })
})
