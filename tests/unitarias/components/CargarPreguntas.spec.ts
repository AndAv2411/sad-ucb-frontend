import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { nextTick, ref } from 'vue'
import { flushPromises, mount, type VueWrapper } from '@vue/test-utils'
import type { BancoPregunta, PreguntaDelBanco } from '@/api/bancoPreguntas'

/**
 * Cargar preguntas al banco (V57). Lo que se fija: el formato esperado está a la vista; un .txt o lo pegado pide el
 * categoría; la vista previa marca solo las nuevas; un .csv trae su categoría por fila; y se mandan solo las marcadas.
 */
const cargar = vi.fn<(preguntas: PreguntaDelBanco[]) => Promise<unknown>>()

vi.mock('@/composables/useBancoPreguntas', () => ({
  useCargarEnBanco: () => ({ mutateAsync: cargar, isPending: ref(false) }),
}))
vi.mock('@/lib/toast', () => ({ toastExito: vi.fn<() => void>(), toastInfo: vi.fn<() => void>() }))

const CargarPreguntas = (await import('@/components/banco/CargarPreguntas.vue')).default

const BANCO: BancoPregunta[] = [
  { id: 1, categoria: 'Ventas', texto: 'Las autorizaciones dejan evidencia.', creadoEn: '', version: 'v1' },
]

async function abrir() {
  const w: VueWrapper = mount(CargarPreguntas, {
    props: { banco: BANCO, visible: false, 'onUpdate:visible': (v: boolean) => w.setProps({ visible: v }) },
    attachTo: document.body,
  })
  montado = w
  await w.setProps({ visible: true })
  await flushPromises()
  await nextTick()
  return w
}

/** Desmontar entre tests: si no, un montado anterior reacciona a los datos del siguiente sobre un DOM ya borrado. */
let montado: VueWrapper | null = null
afterEach(() => {
  montado?.unmount()
  montado = null
})

const $ = (sel: string) => document.body.querySelector(sel)
const $$ = (sel: string) => [...document.body.querySelectorAll(sel)]

async function escribir(sel: string, texto: string) {
  const campo = $(sel) as HTMLInputElement | HTMLTextAreaElement
  campo.value = texto
  campo.dispatchEvent(new Event('input'))
  await flushPromises()
}

beforeEach(() => {
  document.body.innerHTML = ''
  cargar.mockReset().mockResolvedValue({ creadas: [{}, {}], omitidas: 0 })
})

describe('CargarPreguntas', { timeout: 20_000 }, () => {
  it('muestra el formato esperado de los dos tipos, con su plantilla', async () => {
    await abrir()
    expect($('[data-testid="formato"]')?.textContent).toContain('una pregunta por línea')
    expect($('[data-testid="ejemplo-csv"]')?.textContent).toContain('categoria;pregunta')
    expect($('[data-testid="plantilla-txt"]')).not.toBeNull()
    expect($('[data-testid="plantilla-csv"]')).not.toBeNull()
  })

  it('lo pegado pide la categoría; la vista previa marca solo las nuevas y se pueden desmarcar', async () => {
    await abrir()
    await escribir('[data-testid="carga-pegado"]', '1. Los procesos están identificados.\n0 – No existe\n2. Las autorizaciones dejan evidencia.')
    ;($('[data-testid="revisar-pegado"]') as HTMLButtonElement).click()
    await flushPromises()
    expect($('[data-testid="error-carga"]')?.textContent).toContain('Escribe primero la categoría')

    await escribir('#carga-categoria', 'Ventas')
    ;($('[data-testid="revisar-pegado"]') as HTMLButtonElement).click()
    await flushPromises()
    const filas = $$('[data-testid="fila-carga"]')
    expect(filas.map((f) => f.textContent)).toEqual([
      expect.stringContaining('Nueva'),
      expect.stringContaining('Parece una opción de respuesta'),
      expect.stringContaining('Ya está en el banco'),
    ])
    expect($('[data-testid="resumen-carga"]')?.textContent).toContain('1 de 3')

    ;($('[data-testid="confirmar-carga"]') as HTMLButtonElement).click()
    await flushPromises()
    expect(cargar).toHaveBeenCalledWith([{ categoria: 'Ventas', texto: 'Los procesos están identificados.' }])
  })

  it('un .csv trae la categoría de cada fila', async () => {
    const w = await abrir()
    const csv = new File(['categoria;pregunta\nCompras;¿Hay orden de compra?\nNómina;¿Se firma la planilla?'], 'banco.csv', {
      type: 'text/csv',
    })
    w.findComponent({ name: 'ZonaSubida' }).vm.$emit('elegir', csv)
    // `FileReader` responde en una tarea posterior y, con la suite entera cargada, puede tardar.
    await vi.waitFor(() => expect($$('[data-testid="fila-carga"]')).toHaveLength(2))
    ;($('[data-testid="confirmar-carga"]') as HTMLButtonElement).click()
    await flushPromises()
    expect(cargar).toHaveBeenCalledWith([
      { categoria: 'Compras', texto: '¿Hay orden de compra?' },
      { categoria: 'Nómina', texto: '¿Se firma la planilla?' },
    ])
  })

  it('un .txt sin la categoría escrita la pide y no manda nada; con la categoría, toma cada línea', async () => {
    const w = await abrir()
    const zona = w.findComponent({ name: 'ZonaSubida' })
    const txt = () => new File(['1. ¿Hay orden de compra?\r\n\r\n2. ¿Se compara con la factura?'], 'compras.txt')
    zona.vm.$emit('elegir', txt())
    await vi.waitFor(() => expect($('[data-testid="error-carga"]')?.textContent).toContain('Escribe primero la categoría'))
    expect($$('[data-testid="fila-carga"]')).toHaveLength(0)

    await escribir('#carga-categoria', 'Compras')
    zona.vm.$emit('elegir', txt())
    await vi.waitFor(() => expect($$('[data-testid="fila-carga"]')).toHaveLength(2))
    ;($('[data-testid="confirmar-carga"]') as HTMLButtonElement).click()
    await flushPromises()
    expect(cargar).toHaveBeenCalledWith([
      { categoria: 'Compras', texto: '¿Hay orden de compra?' },
      { categoria: 'Compras', texto: '¿Se compara con la factura?' },
    ])
  })

  it('rechaza otros tipos de archivo y un .csv sin las columnas', async () => {
    const w = await abrir()
    const zona = w.findComponent({ name: 'ZonaSubida' })
    zona.vm.$emit('elegir', new File(['x'], 'preguntas.docx'))
    await flushPromises()
    expect($('[data-testid="error-carga"]')?.textContent).toContain('Solo se aceptan archivos .txt o .csv.')
    zona.vm.$emit('elegir', new File(['a;b\n1;2'], 'mal.csv'))
    await vi.waitFor(() => expect($('[data-testid="error-carga"]')?.textContent).toContain('«categoria» y «pregunta»'))
    expect(cargar).not.toHaveBeenCalled()
  })
})
