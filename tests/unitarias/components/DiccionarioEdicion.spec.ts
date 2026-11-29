import { beforeEach, describe, expect, it, vi } from 'vitest'
import { nextTick, ref } from 'vue'
import { mount } from '@vue/test-utils'
import type { DocumentoDiccionario } from '@/api/diccionario'

/**
 * Edición y descripción de las entradas del diccionario (2026-09-28).
 *
 * Lo que más importa fijar: al editar **no se cambia el archivo** —si el
 * documento está en la base de la IA, sus fragmentos describen el archivo
 * actual— y el formulario lo dice en lugar de ofrecer un campo que no haría
 * nada.
 */
const crear = vi.fn<(body: unknown) => Promise<unknown>>().mockResolvedValue({})
const actualizar = vi.fn<(args: unknown) => Promise<unknown>>().mockResolvedValue({})

vi.mock('@/composables/useDiccionario', () => {
  const mutacion = (fn: unknown) => ({ mutateAsync: fn, isPending: ref(false) })
  return {
    useCrearDocumento: () => mutacion(crear),
    useActualizarDocumento: () => mutacion(actualizar),
    useIncorporarAIa: () => mutacion(vi.fn<() => Promise<unknown>>()),
    useRetirarDeIa: () => mutacion(vi.fn<() => Promise<unknown>>()),
    useCambiarUsosIa: () => mutacion(vi.fn<() => Promise<unknown>>()),
    useUsosIa: () => ({ data: ref([]) }),
  }
})
vi.mock('@/lib/toast', () => ({ toastExito: vi.fn<() => void>() }))

const FormDocumento = (await import('@/components/diccionario/FormDocumento.vue')).default
const TarjetaDocumento = (await import('@/components/diccionario/TarjetaDocumento.vue')).default

const doc = (parcial: Partial<DocumentoDiccionario> = {}): DocumentoDiccionario => ({
  id: 7,
  categoria: 'DOCUMENTO',
  nombre: 'NIA 315',
  descripcion: 'Normativa',
  detalle: 'Identificación de riesgos.',
  url: '/api/v1/diccionario/7/download',
  subidoPor: 1,
  subidoEn: '2026-09-28T10:00:00Z',
  admiteIa: true,
  estadoIa: null,
  fragmentosIa: null,
  usosIa: [],
  ...parcial,
})

/** El Dialog de PrimeVue se teletransporta al body: se monta abierto y se lee de ahí. */
async function abrirFormulario(documento?: DocumentoDiccionario) {
  const w = mount(FormDocumento, {
    props: { visible: false, documento },
    attachTo: document.body,
  })
  await w.setProps({ visible: true })
  await nextTick()
  return w
}

const $ = <T extends Element = HTMLElement>(sel: string) => document.body.querySelector<T>(sel)

async function escribir(sel: string, valor: string) {
  const el = $<HTMLInputElement | HTMLTextAreaElement>(sel)!
  el.value = valor
  el.dispatchEvent(new Event('input'))
  await nextTick()
}

async function enviar() {
  $('form')!.dispatchEvent(new Event('submit'))
  await nextTick()
  await nextTick()
}

beforeEach(() => {
  crear.mockClear()
  actualizar.mockClear()
  document.body.innerHTML = ''
})

describe('FormDocumento · alta', () => {
  it('tiene el campo de descripción, además de la sección', async () => {
    await abrirFormulario()
    expect($('#dicDetalle')).not.toBeNull()
    expect($('#dicDescripcion')).not.toBeNull()
    expect(document.body.textContent).toContain('Categoría')
  })

  it('manda la descripción al crear', async () => {
    await abrirFormulario()
    await escribir('#dicNombre', 'Guía de clase')
    await escribir('#dicDetalle', 'Resumen de la NIA 330 para la sub-fase 5.1.')
    // Sin archivo el alta no sale: se comprueba que la descripción llega al
    // esquema con un video, que no lo necesita.
    const video = [...document.body.querySelectorAll('button, [role="radio"], .p-togglebutton')].find((b) =>
      b.textContent?.includes('Video'),
    ) as HTMLElement
    video.click()
    await nextTick()
    await escribir('#dicUrl', 'https://www.youtube.com/watch?v=abc')
    await enviar()

    expect(crear).toHaveBeenCalledWith(
      expect.objectContaining({ detalle: 'Resumen de la NIA 330 para la sub-fase 5.1.' }),
    )
  })

  it('una descripción de más de 5000 caracteres no se envía', async () => {
    await abrirFormulario(doc())
    await escribir('#dicDetalle', 'd'.repeat(5001))
    await enviar()

    expect(actualizar).not.toHaveBeenCalled()
    expect(document.body.textContent).toContain('Máximo 5000 caracteres')
  })
})

describe('FormDocumento · edición', () => {
  it('abre con los datos actuales', async () => {
    await abrirFormulario(doc())
    expect($<HTMLInputElement>('#dicNombre')!.value).toBe('NIA 315')
    expect($<HTMLInputElement>('#dicDescripcion')!.value).toBe('Normativa')
    expect($<HTMLTextAreaElement>('#dicDetalle')!.value).toBe('Identificación de riesgos.')
    expect(document.body.textContent).toContain('Editar entrada del diccionario')
  })

  /** La categoría no se edita: pasar de documento a video es otra entrada. */
  it('no ofrece cambiar el tipo', async () => {
    await abrirFormulario(doc())
    expect(document.body.querySelector('[aria-label="Tipo de entrada"]')).toBeNull()
  })

  /** El archivo tampoco: se dice cómo subir otra versión, en vez de un campo que no haría nada. */
  it('en un documento dice que el archivo no se cambia, y no lo pide', async () => {
    await abrirFormulario(doc())
    expect($('[data-testid="archivo-no-cambia"]')).not.toBeNull()
    expect(document.body.textContent).not.toContain('Elegir archivo')

    await escribir('#dicNombre', 'NIA 315 Revisada')
    await enviar()

    expect(actualizar).toHaveBeenCalledWith({
      id: 7,
      datos: {
        nombre: 'NIA 315 Revisada',
        descripcion: 'Normativa',
        detalle: 'Identificación de riesgos.',
        url: null,
      },
    })
  })

  it('en un video se edita el enlace', async () => {
    await abrirFormulario(
      doc({ categoria: 'VIDEO', url: 'https://www.youtube.com/watch?v=viejo', detalle: null }),
    )
    expect($<HTMLInputElement>('#dicUrl')!.value).toBe('https://www.youtube.com/watch?v=viejo')

    await escribir('#dicUrl', 'https://www.youtube.com/watch?v=nuevo')
    await enviar()

    expect(actualizar).toHaveBeenCalledWith(
      expect.objectContaining({
        datos: expect.objectContaining({ url: 'https://www.youtube.com/watch?v=nuevo', detalle: null }),
      }),
    )
  })

  it('vaciar la descripción la borra', async () => {
    await abrirFormulario(doc())
    await escribir('#dicDetalle', '   ')
    await enviar()

    expect(actualizar).toHaveBeenCalledWith(
      expect.objectContaining({ datos: expect.objectContaining({ detalle: null }) }),
    )
  })
})

describe('TarjetaDocumento', () => {
  const montar = (documento: DocumentoDiccionario, puedeEditar = false) =>
    mount(TarjetaDocumento, {
      props: { documento, puedeBorrar: puedeEditar, puedeEditar, puedeGestionarIa: false },
    })

  it('muestra la descripción', () => {
    expect(montar(doc()).find('[data-testid="detalle"]').text()).toBe('Identificación de riesgos.')
  })

  it('sin descripción no deja un hueco', () => {
    expect(montar(doc({ detalle: null })).find('[data-testid="detalle"]').exists()).toBe(false)
  })

  /** Una descripción larga no empuja todo el listado: se pliega y se abre a pedido. */
  it('una descripción larga se pliega y se abre a pedido', async () => {
    const w = montar(doc({ detalle: 'Texto de referencia. '.repeat(20) }))
    expect(w.find('[data-testid="detalle"]').classes()).toContain('line-clamp-3')

    await w.findAll('button').find((b) => b.text() === 'Ver más')!.trigger('click')
    expect(w.find('[data-testid="detalle"]').classes()).not.toContain('line-clamp-3')
  })

  it('una descripción corta no ofrece "Ver más"', () => {
    expect(montar(doc()).text()).not.toContain('Ver más')
  })

  it('el botón de editar aparece solo para quien puede editar, y avisa con el documento', async () => {
    expect(montar(doc(), false).find('[data-testid="editar"]').exists()).toBe(false)

    const w = montar(doc(), true)
    await w.find('[data-testid="editar"]').trigger('click')
    expect(w.emitted('editar')?.[0]).toEqual([doc()])
  })

  /**
   * Revisión del 2026-11-29: el «Abrir» de un video no incrustable era un botón dentro de un `<a>` (dos elementos
   * interactivos anidados). Ahora es un solo enlace con aspecto de botón, que sigue abriendo aparte y sin `opener`.
   */
  it('el enlace de un video no incrustable es un solo elemento interactivo', () => {
    const w = montar(doc({ categoria: 'VIDEO', url: 'https://videos.example.org/clase-1' }))
    const enlace = w.find('a[href="https://videos.example.org/clase-1"]')

    expect(enlace.exists()).toBe(true)
    expect(enlace.text()).toContain('Abrir')
    expect(enlace.attributes('target')).toBe('_blank')
    expect(enlace.attributes('rel')).toBe('noopener noreferrer')
    expect(enlace.find('button').exists(), 'sin un botón adentro').toBe(false)
  })
})
