import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { instalarSinAutocompletado } from '@/lib/sinAutocompletado'

/** El navegador no recuerda lo que se escribe en los campos de la auditoría (pedido del autor, 2026-10-02). */
let desinstalar: () => void
const esperar = () => new Promise((r) => setTimeout(r, 0))

beforeEach(() => {
  document.body.innerHTML = ''
})
afterEach(() => desinstalar())

function agregar(html: string) {
  const div = document.createElement('div')
  div.innerHTML = html
  document.body.appendChild(div)
  return div
}

describe('sin autocompletado del navegador', () => {
  it('marca los campos que ya estaban al instalarse', () => {
    agregar('<input id="razon"><textarea id="alcance"></textarea>')
    desinstalar = instalarSinAutocompletado()
    expect(document.getElementById('razon')!.getAttribute('autocomplete')).toBe('off')
    expect(document.getElementById('alcance')!.getAttribute('autocomplete')).toBe('off')
  })

  it('marca los que aparecen después, antes de que nadie los toque', async () => {
    desinstalar = instalarSinAutocompletado()
    agregar('<form><input id="monto" type="text" inputmode="decimal"></form>')
    await esperar()
    expect(document.getElementById('monto')!.getAttribute('autocomplete')).toBe('off')
  })

  /** El correo y las contraseñas del inicio de sesión siguen ayudados por el navegador. */
  it('respeta el autocomplete que el campo declara', async () => {
    desinstalar = instalarSinAutocompletado()
    agregar('<input id="email" type="email" autocomplete="email"><input id="nueva" autocomplete="new-password">')
    await esperar()
    expect(document.getElementById('email')!.getAttribute('autocomplete')).toBe('email')
    expect(document.getElementById('nueva')!.getAttribute('autocomplete')).toBe('new-password')
  })

  it('no toca contraseñas, casillas ni archivos', async () => {
    desinstalar = instalarSinAutocompletado()
    agregar('<input id="clave" type="password"><input id="casilla" type="checkbox"><input id="archivo" type="file">')
    await esperar()
    for (const id of ['clave', 'casilla', 'archivo'])
      expect(document.getElementById(id)!.hasAttribute('autocomplete')).toBe(false)
  })
})
