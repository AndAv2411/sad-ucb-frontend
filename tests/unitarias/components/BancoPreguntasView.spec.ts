import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { ref } from 'vue'
import { flushPromises, mount, type VueWrapper } from '@vue/test-utils'
import type { BancoPregunta, PreguntaDelBanco } from '@/api/bancoPreguntas'

/**
 * La pantalla del banco de preguntas del administrador (V57). Lo que se fija: las preguntas por categoría, la búsqueda
 * que dice cuántas de cuántas, el alta con la categoría, y el motivo del backend cuando la pregunta ya está.
 */
const banco = ref<BancoPregunta[]>([])
const crear = vi.fn<(body: PreguntaDelBanco) => Promise<unknown>>()
const mutacion = (fn: unknown) => ({ mutateAsync: fn, isPending: ref(false) })

vi.mock('@/composables/useBancoPreguntas', () => ({
  useBancoPreguntas: () => ({ data: banco, isPending: ref(false), isError: ref(false) }),
  useCrearEnBanco: () => mutacion(crear),
  useEditarEnBanco: () => mutacion(vi.fn<() => Promise<unknown>>()),
  useBorrarDelBanco: () => mutacion(vi.fn<() => Promise<unknown>>()),
  useCargarEnBanco: () => mutacion(vi.fn<() => Promise<unknown>>()),
}))
vi.mock('@/lib/toast', () => ({ toastExito: vi.fn<() => void>(), toastInfo: vi.fn<() => void>() }))
vi.mock('primevue/useconfirm', () => ({ useConfirm: () => ({ require: vi.fn<() => void>() }) }))

const BancoPreguntasView = (await import('@/views/banco/BancoPreguntasView.vue')).default

const delBanco = (id: number, categoria: string, texto: string): BancoPregunta => ({
  id,
  categoria,
  texto,
  creadoEn: '2026-10-08T12:00:00Z',
  version: 'v1',
})

const $ = (sel: string) => document.body.querySelector(sel)

async function escribir(sel: string, texto: string) {
  const campo = $(sel) as HTMLInputElement | HTMLTextAreaElement
  campo.value = texto
  campo.dispatchEvent(new Event('input'))
  await flushPromises()
}

let w: VueWrapper | null = null
const montar = () => {
  w = mount(BancoPreguntasView, { attachTo: document.body, global: { directives: { tooltip: {} } } })
  return w
}

beforeEach(() => {
  document.body.innerHTML = ''
  banco.value = [
    delBanco(1, 'Ventas y cuentas por cobrar', 'Los procesos críticos de la empresa están identificados.'),
    delBanco(2, 'Ventas y cuentas por cobrar', 'Las autorizaciones dejan evidencia.'),
    delBanco(3, 'Compras', 'Las compras siguen un flujo definido.'),
  ]
  crear.mockReset().mockResolvedValue({})
})
afterEach(() => {
  w?.unmount()
  w = null
})

describe('BancoPreguntasView', { timeout: 20_000 }, () => {
  it('muestra las preguntas por categoría, y la búsqueda dice cuántas de cuántas', async () => {
    const w = montar()
    expect(w.find('[data-testid="total-banco"]').text()).toBe('3 preguntas en 2 categorías')
    expect(w.findAll('[data-testid="categoria-banco-admin"]')).toHaveLength(2)
    await escribir('#buscar-banco-admin', 'autorizaciones')
    const grupos = w.findAll('[data-testid="categoria-banco-admin"]')
    expect(grupos).toHaveLength(1)
    expect(grupos[0]!.text()).toContain('1 de 2')
  })

  it('agregar a una categoría la trae escrita; si ya está, se lee el motivo del backend', async () => {
    const { AxiosError } = await import('axios')
    crear.mockRejectedValueOnce(
      new AxiosError('400', 'ERR_BAD_REQUEST', undefined, undefined, {
        status: 400,
        data: { title: 'Datos inválidos', detail: 'texto: esa pregunta ya está en el banco, en «Compras»' },
      } as never),
    )
    const w = montar()
    await w.findAll('[data-testid="categoria-banco-admin"]')[1]!.find('button.p-button').trigger('click')
    await flushPromises()
    expect(($('#banco-categoria') as HTMLInputElement).value).toBe('Compras')
    await escribir('#banco-texto', 'Las compras siguen un flujo definido')
    ;($('[data-testid="guardar-banco"]') as HTMLButtonElement).click()
    await flushPromises()
    expect(crear).toHaveBeenCalledWith({ categoria: 'Compras', texto: 'Las compras siguen un flujo definido' })
    expect($('[data-testid="form-banco"]')?.textContent).toContain('esa pregunta ya está en el banco, en «Compras»')
  })

  it('sin preguntas, invita a cargar', () => {
    banco.value = []
    expect(montar().text()).toContain('El banco todavía no tiene preguntas')
  })
})
