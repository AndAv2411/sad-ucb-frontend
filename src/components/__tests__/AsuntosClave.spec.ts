import { beforeEach, describe, expect, it, vi } from 'vitest'
import { ref } from 'vue'
import { flushPromises, mount } from '@vue/test-utils'
import type { AsuntoClave, AsuntoClaveCampos } from '@/api/asuntosClave'

/**
 * Asuntos clave de la 5.1 (B7, V53). Lo que se fija: cada asunto es una ficha con su título, lo que falta en
 * palabras y solo los campos escritos; el alta exige el título y manda en null lo que queda en blanco; la edición
 * manda la versión y un 409 ofrece cargar la actual; en solo lectura no hay botones.
 */
const asuntos = ref<AsuntoClave[]>([])
const crear = vi.fn<(body: AsuntoClaveCampos) => Promise<unknown>>()
const actualizar = vi.fn<(v: { id: number; body: AsuntoClaveCampos & { version: string } }) => Promise<unknown>>()

vi.mock('@/composables/useAsuntosClave', () => ({
  useAsuntosClave: () => ({
    data: asuntos,
    isPending: ref(false),
    isError: ref(false),
    isFetching: ref(false),
    refetch: vi.fn<() => Promise<void>>(),
  }),
  useCrearAsuntoClave: () => ({ mutateAsync: crear, isPending: ref(false) }),
  useActualizarAsuntoClave: () => ({ mutateAsync: actualizar, isPending: ref(false) }),
  useBorrarAsuntoClave: () => ({ mutateAsync: vi.fn<() => Promise<void>>(), isPending: ref(false) }),
}))
vi.mock('@/lib/toast', () => ({ toastExito: vi.fn<() => void>(), toastInfo: vi.fn<() => void>() }))

const AsuntosClave = (await import('@/components/fase/AsuntosClave.vue')).default

const asunto = (campos: Partial<AsuntoClave>): AsuntoClave => ({
  id: 1,
  faseId: 51,
  titulo: 'Reconocimiento de ingresos',
  practicaEmpresa: null,
  criterioNormativo: null,
  respuestaAuditor: null,
  creadoEn: '2026-10-08T12:00:00Z',
  version: 'v1',
  ...campos,
})

const $ = (sel: string) => document.body.querySelector(sel)

async function escribir(sel: string, texto: string) {
  const campo = $(sel) as HTMLInputElement | HTMLTextAreaElement
  campo.value = texto
  campo.dispatchEvent(new Event('input'))
  await flushPromises()
}

async function enviar() {
  ;($('[data-testid="guardar-asunto"]') as HTMLButtonElement).click()
  await flushPromises()
}

beforeEach(() => {
  document.body.innerHTML = ''
  asuntos.value = []
  crear.mockReset().mockResolvedValue({})
  actualizar.mockReset().mockResolvedValue({})
})

describe('AsuntosClave', { timeout: 20_000 }, () => {
  it('cada asunto es una ficha con lo que falta en palabras y solo los campos escritos', () => {
    asuntos.value = [
      asunto({ id: 1, practicaEmpresa: 'Reconoce al facturar.', criterioNormativo: 'NIIF 15.' }),
      asunto({ id: 2, titulo: 'Valuación del inventario' }),
    ]
    const w = mount(AsuntosClave, { props: { faseId: 51 } })
    const fichas = w.findAll('[data-testid="asunto"]')
    expect(fichas).toHaveLength(2)
    expect(fichas[0]!.find('h3').text()).toBe('Reconocimiento de ingresos')
    expect(fichas[0]!.find('[data-testid="completitud"]').text()).toBe('2 de 3 campos · falta lo que hace el auditor')
    expect(fichas[0]!.find('[data-testid="campo-practicaEmpresa"]').text()).toContain('Reconoce al facturar.')
    expect(fichas[0]!.find('[data-testid="campo-respuestaAuditor"]').exists()).toBe(false)
    expect(fichas[1]!.text()).toContain('Asunto clave N° 2')
    expect(w.find('[data-testid="cantidad-asuntos"]').text()).toBe('2')
  })

  it('el alta exige el título y manda en null lo que queda en blanco', async () => {
    const w = mount(AsuntosClave, { props: { faseId: 51 }, attachTo: document.body })
    await w.find('[data-testid="agregar-asunto"]').trigger('click')
    await flushPromises()
    await enviar()
    expect(crear).not.toHaveBeenCalled()
    expect($('[data-testid="form-asunto"]')?.textContent).toContain('Escribe el título del asunto')

    await escribir('#asuntoTitulo', '  Partes   relacionadas ')
    await escribir('#asunto-criterioNormativo', ' NIC 24. ')
    await escribir('#asunto-respuestaAuditor', '   ')
    await enviar()
    expect(crear).toHaveBeenCalledWith({
      titulo: 'Partes relacionadas',
      practicaEmpresa: null,
      criterioNormativo: 'NIC 24.',
      respuestaAuditor: null,
    })
    w.unmount()
  })

  it('la edición manda la versión, y un conflicto ofrece cargar la actual', async () => {
    const { AxiosError } = await import('axios')
    actualizar.mockRejectedValueOnce(
      new AxiosError('409', 'ERR_BAD_REQUEST', undefined, undefined, {
        status: 409,
        data: { title: 'Conflicto de edición', detail: 'Otro usuario lo modificó.' },
      } as never),
    )
    asuntos.value = [asunto({ id: 7, version: 'v7', practicaEmpresa: 'Factura.' })]
    const w = mount(AsuntosClave, { props: { faseId: 51 }, attachTo: document.body })
    await w.find('[aria-label="Editar asunto clave"]').trigger('click')
    await flushPromises()
    expect(($('#asuntoTitulo') as HTMLInputElement).value).toBe('Reconocimiento de ingresos')
    expect(($('#asunto-practicaEmpresa') as HTMLTextAreaElement).value).toBe('Factura.')

    await escribir('#asunto-respuestaAuditor', 'Prueba de corte.')
    await enviar()
    expect(actualizar).toHaveBeenCalledWith({
      id: 7,
      body: {
        titulo: 'Reconocimiento de ingresos',
        practicaEmpresa: 'Factura.',
        criterioNormativo: null,
        respuestaAuditor: 'Prueba de corte.',
        version: 'v7',
      },
    })
    expect($('[data-testid="form-asunto"]')?.textContent).toContain('Cargar la actual')
    w.unmount()
  })

  it('en solo lectura no hay botones de alta, edición ni borrado', () => {
    asuntos.value = [asunto({})]
    const w = mount(AsuntosClave, { props: { faseId: 51, bloqueado: true } })
    expect(w.find('[data-testid="agregar-asunto"]').exists()).toBe(false)
    expect(w.find('[aria-label="Editar asunto clave"]').exists()).toBe(false)
    expect(w.find('[aria-label="Eliminar asunto clave"]').exists()).toBe(false)
  })

  it('sin asuntos, lo dice; en solo lectura no invita a agregar', () => {
    const w = mount(AsuntosClave, { props: { faseId: 51 } })
    expect(w.text()).toContain('Todavía no hay asuntos clave')
    expect(w.text()).toContain('Agrega cada asunto')
    const lectura = mount(AsuntosClave, { props: { faseId: 51, bloqueado: true } })
    expect(lectura.text()).not.toContain('Agrega cada asunto')
  })

  it('si otra persona lo borró mientras se editaba, cierra el diálogo en vez de mostrar el error', async () => {
    const { AxiosError } = await import('axios')
    actualizar.mockRejectedValueOnce(
      new AxiosError('404', 'ERR_BAD_REQUEST', undefined, undefined, {
        status: 404,
        data: { title: 'Asunto clave no encontrado', detail: 'No existe el asunto clave 7.' },
      } as never),
    )
    asuntos.value = [asunto({ id: 7 })]
    const w = mount(AsuntosClave, { props: { faseId: 51 }, attachTo: document.body })
    await w.find('[aria-label="Editar asunto clave"]').trigger('click')
    await flushPromises()
    await enviar()
    expect($('[data-testid="form-asunto"]')).toBeNull()
    w.unmount()
  })
})
