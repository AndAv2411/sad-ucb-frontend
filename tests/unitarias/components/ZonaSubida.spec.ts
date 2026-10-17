import { describe, expect, it } from 'vitest'
import { mount } from '@vue/test-utils'
import ZonaSubida from '@/components/archivos/ZonaSubida.vue'
import IconoArchivo from '@/components/archivos/IconoArchivo.vue'

/** La zona de subida de archivos (2026-10-02): se elige o se arrastra, y solo entrega el archivo. */
function montar(props: Record<string, unknown> = {}) {
  return mount(ZonaSubida, { props: { accept: '.pdf', detalle: 'PDF, hasta 25 MB.', ...props } })
}

const pdf = () => new File(['x'], 'estados-financieros.pdf', { type: 'application/pdf' })

/** Elige un archivo como el usuario: en jsdom `files` es de solo lectura, así que se define a mano. */
async function elegir(w: ReturnType<typeof montar>, archivo: File) {
  const input = w.find('input[type="file"]')
  Object.defineProperty(input.element, 'files', { value: [archivo], configurable: true })
  await input.trigger('change')
}

describe('ZonaSubida', () => {
  it('entrega el archivo elegido y dice qué se acepta', async () => {
    const w = montar()
    expect(w.find('input[type="file"]').attributes('accept')).toBe('.pdf')
    expect(w.text()).toContain('PDF, hasta 25 MB.')
    const archivo = pdf()
    await elegir(w, archivo)
    expect(w.emitted('elegir')?.[0]).toEqual([archivo])
  })

  it('entrega el primer archivo soltado, y se ilumina mientras se arrastra encima', async () => {
    const w = montar()
    const zona = w.find('[data-testid="zona-subida"]')
    await zona.trigger('dragenter')
    expect(zona.classes()).toContain('zona-encima')

    const archivo = pdf()
    await zona.trigger('drop', { dataTransfer: { files: [archivo, pdf()] } })
    expect(w.emitted('elegir')?.[0]).toEqual([archivo])
    expect(zona.classes()).not.toContain('zona-encima')
  })

  it('subiendo o deshabilitada, lo soltado no se entrega', async () => {
    const w = montar({ cargando: true })
    expect(w.text()).toContain('Subiendo')
    await w.find('[data-testid="zona-subida"]').trigger('drop', { dataTransfer: { files: [pdf()] } })
    expect(w.emitted('elegir')).toBeUndefined()

    const deshabilitada = montar({ deshabilitada: true })
    expect(deshabilitada.find('button').attributes('disabled')).toBeDefined()
  })

  it('el ícono de un archivo lleva su extensión, salvo el chico', () => {
    expect(mount(IconoArchivo, { props: { nombre: 'balance.xlsx' } }).text()).toBe('XLSX')
    expect(mount(IconoArchivo, { props: { nombre: 'balance.xlsx', chico: true } }).text()).toBe('')
  })
})
