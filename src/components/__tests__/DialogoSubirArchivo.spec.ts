import { afterEach, describe, expect, it } from 'vitest'
import { mount, type VueWrapper } from '@vue/test-utils'
import { nextTick } from 'vue'
import DialogoSubirArchivo from '@/components/fase/DialogoSubirArchivo.vue'
import { MAX_DESCRIPCION_EVIDENCIA } from '@/schemas/limites'

/**
 * El paso entre elegir un archivo y subirlo, con su descripción opcional (2026-09-22).
 *
 * Como en `DialogoPasswordTemporal.spec.ts`, **todo se busca en `document.body`**: el `Dialog` de
 * PrimeVue se renderiza en un teleport.
 */
let montado: VueWrapper | null = null

async function montar(archivo: File | null) {
  montado = mount(DialogoSubirArchivo, {
    props: {
      archivo,
      'onUpdate:archivo': (v: File | null) => montado?.setProps({ archivo: v }),
    },
    attachTo: document.body,
  })
  await nextTick()
  return montado
}

afterEach(() => {
  montado?.unmount()
  montado = null
})

const pdf = (nombre = 'acta.pdf') => new File(['contenido'], nombre, { type: 'application/pdf' })

function elemento<T extends HTMLElement>(selector: string): T {
  const el = document.body.querySelector<T>(selector)
  if (!el) throw new Error(`No se encontró ${selector}`)
  return el
}

async function escribir(texto: string) {
  const campo = elemento<HTMLTextAreaElement>('#descripcionArchivo')
  campo.value = texto
  campo.dispatchEvent(new Event('input'))
  await nextTick()
}

describe('DialogoSubirArchivo', () => {
  it('sin archivo no muestra nada', async () => {
    await montar(null)
    expect(document.body.querySelector('#descripcionArchivo')).toBeNull()
  })

  it('muestra el archivo elegido, para confirmar que es el correcto', async () => {
    await montar(pdf('estados-financieros-2025.pdf'))
    expect(elemento('[data-test="nombre-archivo"]').textContent).toBe('estados-financieros-2025.pdf')
  })

  it('emite la descripción recortada al subir', async () => {
    const w = await montar(pdf())
    await escribir('  Acta de la reunión de inicio  ')
    elemento('[data-test="subir"]').click()
    expect(w.emitted('subir')).toEqual([['Acta de la reunión de inicio']])
  })

  it('la descripción es opcional: se puede subir sin escribir nada', async () => {
    const w = await montar(pdf())
    elemento('[data-test="subir"]').click()
    expect(w.emitted('subir')).toEqual([['']])
  })

  it('cancelar cierra sin subir', async () => {
    const w = await montar(pdf())
    elemento('[data-test="cancelar"]').click()
    await nextTick()
    expect(w.emitted('update:archivo')).toEqual([[null]])
    expect(w.emitted('subir')).toBeUndefined()
  })

  it('no deja escribir más que la columna de la base', async () => {
    await montar(pdf())
    expect(elemento<HTMLTextAreaElement>('#descripcionArchivo').maxLength).toBe(MAX_DESCRIPCION_EVIDENCIA)
  })

  /**
   * Es el descuido fácil: el diálogo se reusa, y sin el reinicio el segundo archivo saldría con la
   * descripción del primero — o sea, descrito mal y sin que nadie lo note.
   */
  it('un archivo nuevo empieza con la descripción vacía', async () => {
    const w = await montar(pdf('primero.pdf'))
    await escribir('Descripción del primero')
    await w.setProps({ archivo: null })
    await w.setProps({ archivo: pdf('segundo.pdf') })
    await nextTick()
    expect(elemento<HTMLTextAreaElement>('#descripcionArchivo').value).toBe('')
  })
})
