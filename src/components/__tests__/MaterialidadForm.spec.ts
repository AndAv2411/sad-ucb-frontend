import { describe, expect, it, vi } from 'vitest'
import { mount } from '@vue/test-utils'
import { ref } from 'vue'

/**
 * Ningún campo numérico de la materialidad admite el signo menos (2026-09-22).
 *
 * No era solo una regla de negocio. En los campos con sufijo " %" (el rango PIE y los dos
 * porcentajes) un "-" suelto **no se podía borrar con Backspace**, y lo que se escribía después se
 * le pegaba ("-25 %"). Se resuelve cancelando la tecla en el propio campo (`bloquearSignoMenos`) y
 * **no con `:min`**, que el proyecto prohíbe en los `InputNumber` porque PrimeVue recorta en
 * silencio. Este test es el que evita que un campo nuevo, o uno tocado, pierda el bloqueo.
 */
vi.mock('@/composables/useMaterialidad', () => ({
  useMaterialidad: () => ({
    data: ref(null),
    isPending: ref(false),
    isError: ref(false),
    isFetching: ref(false),
    refetch: vi.fn<() => Promise<void>>(),
  }),
  useGuardarMaterialidad: () => ({ mutateAsync: vi.fn<() => Promise<void>>(), isPending: ref(false) }),
}))

vi.mock('@/composables/useCambiosSinGuardar', () => ({
  useCambiosSinGuardar: () => ({ hayCambios: ref(false), marcarGuardado: vi.fn<() => void>() }),
}))

const MaterialidadForm = (await import('@/components/fase/MaterialidadForm.vue')).default

const CAMPOS = [
  'valorBase',
  'rangoPieMin',
  'rangoPieMax',
  'porcentajeSeleccionado',
  'valorRedondeado',
  'rangoDesempenoMin',
  'rangoDesempenoMax',
  'porcentajeDesempeno',
  'valorDesempenoRedondeado',
]

describe('MaterialidadForm · campos numéricos', () => {
  /** Lo que hace el navegador al pulsar la tecla: si alguien cancela el `keydown`, no se escribe. */
  function pulsar(input: HTMLElement, tecla: string): boolean {
    const evento = new KeyboardEvent('keydown', { key: tecla, bubbles: true, cancelable: true })
    input.dispatchEvent(evento)
    return evento.defaultPrevented
  }

  it.each(CAMPOS)('%s no deja escribir el signo menos', (campo) => {
    const w = mount(MaterialidadForm, { props: { faseId: 1 }, attachTo: document.body })
    const input = w.find(`#${campo}`)

    expect(input.exists()).toBe(true)
    expect(pulsar(input.element as HTMLElement, '-')).toBe(true)
    w.unmount()
  })

  /**
   * Bloquear de más sería peor: los dígitos y el separador decimal tienen que seguir entrando.
   * Backspace y Delete no se prueban acá: PrimeVue los maneja por su cuenta y cancela ese
   * `keydown` él mismo, así que no dicen nada de este manejador (se comprobaron en el navegador).
   */
  it('deja pasar los dígitos y el separador decimal', () => {
    const w = mount(MaterialidadForm, { props: { faseId: 1 }, attachTo: document.body })
    const input = w.find('#rangoPieMin').element as HTMLElement

    const bloqueadas = ['5', '0', ',', '.'].filter((tecla) => pulsar(input, tecla))
    expect(bloqueadas).toEqual([])
    w.unmount()
  })
})

/**
 * El rango de 70–80 % para el % de desempeño se quitó (2026-09-23), a pedido del usuario: no viene de
 * la cátedra. Ni la ayuda fija ni el aviso al salirse del rango tienen que volver.
 */
describe('MaterialidadForm · % de desempeño sin umbral sugerido', () => {
  it('no muestra ningún rango sugerido, ni siquiera con un valor fuera de 70–80 %', async () => {
    const w = mount(MaterialidadForm, { props: { faseId: 1 } })
    const vm = w.vm as unknown as { form: { porcentajeDesempeno: number } }
    vm.form.porcentajeDesempeno = 60
    // Más que la demora de 500 ms con la que se mostraba el aviso.
    await new Promise((r) => setTimeout(r, 650))

    expect(w.text()).not.toMatch(/70 %|80 %|rango sugerido/i)
  })
})

/**
 * "Se debe elegir un umbral antes de especificar el usado" (2026-09-23): el campo del % de desempeño no se
 * habilita hasta que el rango de desempeño esté completo.
 */
describe('MaterialidadForm · el rango de desempeño va antes que el %', () => {
  type Vm = { form: { rangoDesempenoMin: number | null; rangoDesempenoMax: number | null; porcentajeDesempeno: number | null } }
  const deshabilitado = (w: ReturnType<typeof mount>) => w.find('#porcentajeDesempeno').attributes('disabled') !== undefined

  it('el % de desempeño arranca deshabilitado, con la indicación de elegir el rango', () => {
    const w = mount(MaterialidadForm, { props: { faseId: 1 } })

    expect(deshabilitado(w)).toBe(true)
    expect(w.text()).toContain('Elige el rango antes de indicar el % usado')
  })

  it('se habilita cuando el rango está completo, y no antes', async () => {
    const w = mount(MaterialidadForm, { props: { faseId: 1 } })
    const vm = w.vm as unknown as Vm

    vm.form.rangoDesempenoMin = 70
    await w.vm.$nextTick()
    expect(deshabilitado(w)).toBe(true)

    vm.form.rangoDesempenoMax = 80
    await w.vm.$nextTick()
    expect(deshabilitado(w)).toBe(false)
  })

  /** Filas guardadas antes de que existiera el rango: el valor se puede seguir editando. */
  it('si ya trae un % de desempeño, queda habilitado aunque falte el rango', async () => {
    const w = mount(MaterialidadForm, { props: { faseId: 1 } })
    ;(w.vm as unknown as Vm).form.porcentajeDesempeno = 75
    await w.vm.$nextTick()

    expect(deshabilitado(w)).toBe(false)
  })
})
