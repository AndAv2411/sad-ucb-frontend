import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { nextTick, ref } from 'vue'
import { flushPromises, mount } from '@vue/test-utils'
import ApartadoFicha from '@/components/ficha/ApartadoFicha.vue'
import IndiceFicha from '@/components/ficha/IndiceFicha.vue'
import CronogramaEncargo from '@/components/fase/CronogramaEncargo.vue'
import type { MarcaApartado } from '@/api/apartados'
import { contenidoDe, huellaDe } from '@/lib/ficha'

/**
 * Las fichas de texto por apartados (2026-10-04, pedido del autor: «que se vean más llamativas»). Lo que se fija acá
 * no es el dibujo sino lo que el dibujo promete: que **completo lo decide una persona** con el botón —escribir y salir
 * del campo no alcanza—, que la marca deja de valer si el texto cambia, que lo marcado es lo guardado, que el índice
 * lleva al campo, y que el título sigue siendo el rótulo del campo para un lector de pantalla.
 */

const query = (data: unknown) => ({
  data: ref(data),
  isPending: ref(false),
  isError: ref(false),
  isFetching: ref(false),
  error: ref(null),
  refetch: vi.fn<() => void>(),
})

const guardarEntorno = vi.fn<(body: unknown) => Promise<unknown>>()
const marcarApartado = vi.fn<(v: { clave: string; huella: string }) => Promise<MarcaApartado>>()
const desmarcarApartado = vi.fn<(clave: string) => Promise<void>>()
const marcas = ref<MarcaApartado[]>([])

vi.mock('@/composables/useEntornoExterno', () => ({
  useEntornoExterno: () =>
    query({
      sectorEconomico: 'Comercio mayorista',
      marcoRegulatorio: null,
      marcoNormativo: '   ',
      factoresEconomicosActuales: null,
      objetivosEstrategias: null,
      competidores: [{ razonSocial: 'Distribuidora Sur', orden: 1 }],
      version: null,
    }),
  useGuardarEntornoExterno: () => ({ mutateAsync: guardarEntorno, isPending: ref(false) }),
}))

vi.mock('@/composables/useMarcasApartados', () => ({
  useMarcasApartados: () => ({ data: marcas, isPending: ref(false) }),
  useCambiarMarcaApartado: () => ({
    marcar: {
      mutateAsync: async (v: { clave: string; huella: string }) => {
        const marca = await marcarApartado(v)
        marcas.value = [...marcas.value.filter((m) => m.clave !== v.clave), marca]
        return marca
      },
    },
    desmarcar: {
      mutateAsync: async (clave: string) => {
        await desmarcarApartado(clave)
        marcas.value = marcas.value.filter((m) => m.clave !== clave)
      },
    },
  }),
}))

const EntornoExternoForm = (await import('@/components/fase/EntornoExternoForm.vue')).default

const marca = (clave: string, texto: string): MarcaApartado => ({
  clave,
  huella: huellaDe(contenidoDe([texto])),
  marcadoPor: 7,
  marcadoPorNombre: 'Ana Quispe',
  marcadoEn: '2026-10-04T18:30:00Z',
})

beforeEach(() => {
  marcas.value = []
  guardarEntorno.mockReset().mockResolvedValue({})
  marcarApartado.mockReset().mockImplementation(async (v) => ({ ...marca(v.clave, ''), huella: v.huella }))
  desmarcarApartado.mockReset().mockResolvedValue()
})
afterEach(() => {
  vi.useRealTimers()
  document.body.innerHTML = ''
})

describe('ApartadoFicha', () => {
  it('con `para`, el título es el rótulo del campo', () => {
    const w = mount(ApartadoFicha, {
      props: { id: 'apartado-x', icono: 'pi pi-book', titulo: 'Marco normativo', para: 'x', estado: 'pendiente' },
      slots: { default: '<textarea id="x" />' },
    })
    expect(w.find('label[for="x"]').text()).toBe('Marco normativo')
    expect(w.text()).toContain('Por completar')
    expect(w.find('[data-testid="marcar-completo"]').exists()).toBe(false)
  })

  it('sin `estado` no muestra estado ni pie (la 2.2)', () => {
    const w = mount(ApartadoFicha, { props: { id: 'apartado-y', icono: 'pi pi-map', titulo: 'Trabajo de campo' } })
    expect(w.find('.apartado-estado').exists()).toBe(false)
    expect(w.find('.apartado-pie').exists()).toBe(false)
    expect(w.find('section').attributes('aria-labelledby')).toBe('apartado-y-titulo')
  })

  it('al marcarlo celebra, y la celebración se va sola', async () => {
    vi.useFakeTimers()
    const alMarcar = vi.fn<() => Promise<boolean>>().mockResolvedValue(true)
    const w = mount(ApartadoFicha, {
      props: { id: 'apartado-z', icono: 'pi pi-book', titulo: 'Sector', estado: 'redactando', editable: true, alMarcar },
    })
    await w.find('[data-testid="marcar-completo"]').trigger('click')
    await flushPromises()
    expect(alMarcar).toHaveBeenCalledOnce()
    expect(w.find('.apartado-celebra').exists()).toBe(true)
    expect(w.findAll('.chispa')).toHaveLength(8)

    vi.advanceTimersByTime(600)
    await nextTick()
    expect(w.find('.chispa').exists()).toBe(false)
  })

  it('si no se pudo marcar, no celebra', async () => {
    const alMarcar = vi.fn<() => Promise<boolean>>().mockResolvedValue(false)
    const w = mount(ApartadoFicha, {
      props: { id: 'apartado-z', icono: 'pi pi-book', titulo: 'Sector', estado: 'redactando', editable: true, alMarcar },
    })
    await w.find('[data-testid="marcar-completo"]').trigger('click')
    await flushPromises()
    expect(w.find('.apartado-celebra').exists()).toBe(false)
  })

  it('completo dice quién lo marcó; sin permiso de edición no hay botones', () => {
    const w = mount(ApartadoFicha, {
      props: {
        id: 'apartado-z',
        icono: 'pi pi-book',
        titulo: 'Sector',
        estado: 'completo',
        marca: marca('sectorEconomico', 'x'),
      },
    })
    expect(w.find('.apartado-firma').text()).toContain('Marcado completo por Ana Quispe')
    expect(w.find('button').exists()).toBe(false)
  })
})

describe('IndiceFicha', () => {
  const apartados = [
    { id: 'apartado-a', titulo: 'Sector', icono: 'pi pi-chart-bar', estado: 'completo' as const, destino: 'a' },
    { id: 'apartado-b', titulo: 'Marco', icono: 'pi pi-book', estado: 'redactando' as const, destino: 'b' },
  ]

  it('cuenta solo los completos y marca el activo', () => {
    const w = mount(IndiceFicha, { props: { apartados, activo: 'apartado-b' } })
    expect(w.text()).toContain('1 de 2 apartados completos')
    const items = w.findAll('button.indice-item')
    expect(items[1]!.attributes('aria-current')).toBe('true')
    expect(items[0]!.text()).toContain('(completo)')
    expect(items[1]!.text()).toContain('(en redacción)')
  })

  it('elegir un apartado le da el foco a su campo', async () => {
    document.body.innerHTML = '<section id="apartado-b" class="apartado-ficha"><textarea id="b"></textarea></section>'
    Element.prototype.scrollIntoView = vi.fn<() => void>()
    const w = mount(IndiceFicha, { props: { apartados }, attachTo: document.body })
    await w.findAll('button.indice-item')[1]!.trigger('click')
    expect(document.activeElement?.id).toBe('b')
    w.unmount()
  })
})

describe('EntornoExternoForm por apartados', () => {
  const estadoDe = (w: ReturnType<typeof mount>, clave: string) =>
    w.find(`#apartado-${clave} .apartado-estado`).text()

  /** Pedido del autor: escribir y salir del campo no lo da por completo. Sin marca, todo lo escrito está en redacción. */
  it('escribir y salir no lo completa: queda «En redacción» hasta que se marca', async () => {
    const w = mount(EntornoExternoForm, { props: { faseId: 1 }, attachTo: document.body })
    expect(estadoDe(w, 'sectorEconomico')).toBe('En redacción')
    expect(estadoDe(w, 'marcoNormativo')).toBe('Por completar')

    const campo = w.find('#marcoRegulatorio')
    ;(campo.element as HTMLTextAreaElement).focus()
    await campo.setValue('Ley 393')
    ;(w.find('#factoresEconomicosActuales').element as HTMLTextAreaElement).focus()
    await nextTick()
    expect(estadoDe(w, 'marcoRegulatorio')).toBe('En redacción')
    expect(w.find('[data-testid="indice-ficha"]').text()).toContain('0 de 6 apartados completos')
    w.unmount()
  })

  /** Lo que se marca es lo que queda guardado: con cambios, el botón guarda primero y después marca. */
  it('marcar guarda antes los cambios, y lo deja completo con la huella de lo escrito', async () => {
    const w = mount(EntornoExternoForm, { props: { faseId: 1 } })
    await w.find('#marcoRegulatorio').setValue('Ley 393')
    await w.find('#apartado-marcoRegulatorio [data-testid="marcar-completo"]').trigger('click')
    await flushPromises()

    expect(guardarEntorno).toHaveBeenCalledOnce()
    expect(marcarApartado).toHaveBeenCalledWith({ clave: 'marcoRegulatorio', huella: huellaDe('Ley 393') })
    expect(estadoDe(w, 'marcoRegulatorio')).toBe('Completo')
    expect(w.find('[data-testid="indice-ficha"]').text()).toContain('1 de 6 apartados completos')
  })

  it('sin cambios, marcar no vuelve a guardar', async () => {
    const w = mount(EntornoExternoForm, { props: { faseId: 1 } })
    await w.find('#apartado-sectorEconomico [data-testid="marcar-completo"]').trigger('click')
    await flushPromises()
    expect(guardarEntorno).not.toHaveBeenCalled()
    expect(marcarApartado).toHaveBeenCalledWith({ clave: 'sectorEconomico', huella: huellaDe('Comercio mayorista') })
  })

  /** La otra mitad del pedido: si alguien lo cambia después, la marca deja de valer sola, y lo avisa. */
  it('cambiar un apartado marcado lo vuelve a «En redacción», con el aviso y «Marcar de nuevo»', async () => {
    marcas.value = [marca('sectorEconomico', 'Comercio mayorista')]
    const w = mount(EntornoExternoForm, { props: { faseId: 1 } })
    expect(estadoDe(w, 'sectorEconomico')).toBe('Completo')
    expect(w.find('#apartado-sectorEconomico .apartado-firma').text()).toContain('Ana Quispe')

    await w.find('#sectorEconomico').setValue('Comercio mayorista y minorista')
    expect(estadoDe(w, 'sectorEconomico')).toBe('En redacción')
    expect(w.find('#apartado-sectorEconomico .apartado-firma').text()).toContain(
      'Cambió desde que Ana Quispe lo marcó completo',
    )
    expect(w.find('#apartado-sectorEconomico [data-testid="marcar-completo"]').text()).toBe('Marcar de nuevo')

    // Volver al texto marcado lo deja completo otra vez: la huella coincide.
    await w.find('#sectorEconomico').setValue('Comercio mayorista ')
    expect(estadoDe(w, 'sectorEconomico')).toBe('Completo')
  })

  it('reabrir quita la marca', async () => {
    marcas.value = [marca('sectorEconomico', 'Comercio mayorista')]
    const w = mount(EntornoExternoForm, { props: { faseId: 1 } })
    await w.find('#apartado-sectorEconomico [data-testid="reabrir-apartado"]').trigger('click')
    await flushPromises()
    expect(desmarcarApartado).toHaveBeenCalledWith('sectorEconomico')
    expect(estadoDe(w, 'sectorEconomico')).toBe('En redacción')
  })

  it('en una sub-fase bloqueada se ven las marcas pero no los botones', () => {
    marcas.value = [marca('sectorEconomico', 'Comercio mayorista')]
    const w = mount(EntornoExternoForm, { props: { faseId: 1, bloqueado: true } })
    expect(estadoDe(w, 'sectorEconomico')).toBe('Completo')
    expect(w.find('[data-testid="marcar-completo"]').exists()).toBe(false)
    expect(w.find('[data-testid="reabrir-apartado"]').exists()).toBe(false)
  })
})

describe('CronogramaEncargo', () => {
  it('dibuja lo que tiene fechas y dice cuánto dura', () => {
    const w = mount(CronogramaEncargo, {
      props: {
        periodos: [
          { clave: 'encargo', etiqueta: 'Encargo', inicio: new Date(2026, 2, 1), fin: new Date(2026, 10, 30) },
          { clave: 'campo', etiqueta: 'Trabajo de campo', inicio: null, fin: null },
        ],
      },
    })
    expect(w.findAll('.cronograma-barra')).toHaveLength(1)
    expect(w.text()).toContain('9 meses')
    expect(w.text()).toContain('Por definir')
    expect(w.text()).toContain('Del 01/03/2026 al 30/11/2026')
  })
})
