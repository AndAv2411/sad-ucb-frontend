import { beforeEach, describe, expect, it, vi } from 'vitest'
import { mount } from '@vue/test-utils'
import { nextTick, ref } from 'vue'

/**
 * Cambiar de paso en 4.2 no puede descartar en silencio lo que se escribió.
 *
 * Los tres pasos se montan con `v-if`, así que salir de "Configuración"
 * desmonta el formulario. El aviso de `FaseView` cubre irse de la página, no
 * moverse dentro de ella, y hasta el 2026-09-21 lo escrito se perdía sin decir
 * nada. Lo que se prueba acá son las tres ramas de esa decisión.
 */
const requireConfirm = vi.fn<(opciones: Record<string, unknown>) => void>()
vi.mock('primevue/useconfirm', () => ({ useConfirm: () => ({ require: requireConfirm }) }))

const hayCambios = vi.fn<() => boolean>(() => false)
const guardarPendientes = vi.fn<() => Promise<'sin-cambios' | 'guardado' | 'fallo'>>(async () => 'guardado')
vi.mock('@/composables/useCambiosSinGuardar', () => ({
  usarRegistroFormularios: () => ({
    hayCambios,
    registrar: () => () => {},
    guardarPendientes,
  }),
  useCambiosSinGuardar: () => ({ hayCambios: ref(false), marcarGuardado: vi.fn<() => void>() }),
}))

const lista = ref([
  { id: 1, nombre: 'Cuentas por cobrar', poblacionNombre: null, totalRegistrosPoblacion: null, totalMontoPoblacion: null, tamanoMuestra: null, ejecutadoEn: null },
  { id: 2, nombre: 'Inventarios', poblacionNombre: 'inv', totalRegistrosPoblacion: 30, totalMontoPoblacion: 100, tamanoMuestra: 5, ejecutadoEn: '2026-09-30T10:00:00Z' },
])
const crearMuestreo = vi.fn<(nombre: string) => Promise<unknown>>()
vi.mock('@/composables/useMuestreo', () => ({
  useMuestreos: () => ({ data: lista, isPending: ref(false), isError: ref(false) }),
  useCrearMuestreo: () => ({ mutateAsync: crearMuestreo, isPending: ref(false) }),
  useBorrarMuestreo: () => ({ mutateAsync: vi.fn<() => Promise<void>>(), isPending: ref(false) }),
}))

// Los tres pasos se reemplazan por marcadores: acá se prueba el panel, no su contenido.
vi.mock('@/components/fase/MuestreoPoblacion.vue', () => ({
  default: { name: 'MuestreoPoblacion', template: '<div data-test="paso-poblacion" />' },
}))
vi.mock('@/components/fase/MuestreoConfiguracion.vue', () => ({
  default: { name: 'MuestreoConfiguracion', template: '<div data-test="paso-configuracion" />' },
}))
vi.mock('@/components/fase/MuestreoResultado.vue', () => ({
  default: { name: 'MuestreoResultado', template: '<div data-test="paso-resultado" />' },
}))

const MuestreoPanel = (await import('@/components/fase/MuestreoPanel.vue')).default

function montar() {
  return mount(MuestreoPanel, { props: { faseId: 1 } })
}

/** Mueve el stepper como lo haría un clic, a través del v-model que el panel controla. */
async function pedirPaso(w: ReturnType<typeof montar>, destino: number) {
  w.findComponent({ name: 'Steps' }).vm.$emit('update:activeStep', destino)
  await nextTick()
  await nextTick()
}

beforeEach(() => {
  hayCambios.mockReturnValue(false)
  guardarPendientes.mockReset()
  guardarPendientes.mockResolvedValue('guardado')
  requireConfirm.mockReset()
})

/** Deja correr la promesa del aviso y, si hay, la del guardado. */
async function resolver() {
  await Promise.resolve()
  await Promise.resolve()
  await nextTick()
}

const pasoMarcado = (w: ReturnType<typeof montar>) =>
  w.findAll('.p-steps-item').findIndex((i) => i.classes('p-steps-item-active'))

describe('MuestreoPanel · cambiar de paso', () => {
  it('sin cambios pendientes cambia de paso sin preguntar nada', async () => {
    const w = montar()
    await pedirPaso(w, 1)

    expect(requireConfirm).not.toHaveBeenCalled()
    expect(w.find('[data-test="paso-configuracion"]').exists()).toBe(true)
  })

  /** Piloto, 2026-10-25: «Siguiente: sortear la muestra», desde la población, lleva al sorteo. */
  it('el botón de la población para seguir lleva al paso del sorteo', async () => {
    const w = montar()
    w.findComponent({ name: 'MuestreoPoblacion' }).vm.$emit('irAlSorteo')
    await nextTick()
    await nextTick()
    expect(w.find('[data-test="paso-configuracion"]').exists()).toBe(true)
    expect(pasoMarcado(w)).toBe(1)
  })

  /** El caso que se perdía en silencio. */
  it('con cambios pendientes pregunta antes de cambiar', async () => {
    hayCambios.mockReturnValue(true)
    const w = montar()
    await pedirPaso(w, 1)

    expect(requireConfirm).toHaveBeenCalledTimes(1)
    // Mientras no se responda, no se movió de donde estaba.
    expect(w.find('[data-test="paso-poblacion"]').exists()).toBe(true)
  })

  it('"Guardar y cambiar" guarda lo pendiente y después cambia', async () => {
    hayCambios.mockReturnValue(true)
    const w = montar()
    await pedirPaso(w, 1)
    ;(requireConfirm.mock.calls[0]![0].accept as () => void)()
    await resolver()

    expect(guardarPendientes).toHaveBeenCalledTimes(1)
    expect(w.find('[data-test="paso-configuracion"]').exists()).toBe(true)
  })

  /** El motivo del fallo ya está en el formulario; irse lo escondería. */
  it('si guardar falla, se queda donde estaba', async () => {
    hayCambios.mockReturnValue(true)
    guardarPendientes.mockResolvedValue('fallo')
    const w = montar()
    await pedirPaso(w, 1)
    ;(requireConfirm.mock.calls[0]![0].accept as () => void)()
    await resolver()

    expect(w.find('[data-test="paso-poblacion"]').exists()).toBe(true)
    expect(pasoMarcado(w)).toBe(0)
  })

  it('"Descartar y cambiar" cambia sin guardar', async () => {
    hayCambios.mockReturnValue(true)
    const w = montar()
    await pedirPaso(w, 1)
    ;(requireConfirm.mock.calls[0]![0].reject as () => void)()
    await resolver()

    expect(guardarPendientes).not.toHaveBeenCalled()
    expect(w.find('[data-test="paso-configuracion"]').exists()).toBe(true)
  })

  /** Cerrar con Escape cuenta como quedarse — misma convención que el aviso de FaseView. */
  it('cerrar el aviso con Escape cuenta como quedarse', async () => {
    hayCambios.mockReturnValue(true)
    const w = montar()
    await pedirPaso(w, 1)
    ;(requireConfirm.mock.calls[0]![0].onHide as () => void)()
    await resolver()

    expect(w.find('[data-test="paso-poblacion"]').exists()).toBe(true)
  })

  /**
   * El atasco (2026-09-22): el stepper se marcaba en el paso pedido aunque el
   * cambio no se hiciera, y volver a pulsarlo no hacía nada. Tiene que quedar
   * marcando el paso donde de verdad se está, y aceptar el mismo pedido otra vez.
   */
  it('al quedarse, el stepper vuelve a marcar el paso real y se puede volver a pedir', async () => {
    hayCambios.mockReturnValue(true)
    const w = montar()
    // Un clic de verdad en el paso, y no el evento: el estado interno de `Steps`
    // cambia en su manejador de clic, que es justo lo que quedaba desincronizado.
    const clicEnPaso = async (i: number) => {
      await w.findAll('.p-steps-item-link')[i]!.trigger('click')
      await nextTick()
    }
    await clicEnPaso(1)
    ;(requireConfirm.mock.calls[0]![0].onHide as () => void)()
    await resolver()

    expect(pasoMarcado(w)).toBe(0)

    await clicEnPaso(1)
    expect(requireConfirm).toHaveBeenCalledTimes(2)
  })
})

/**
 * Varios muestreos por sub-fase (pedido de auditoría, 2026-09-30): se elige cuál, y cambiar de muestreo
 * con cambios sin guardar pregunta igual que cambiar de paso.
 */
describe('MuestreoPanel · varios muestreos', () => {
  it('lista los muestreos y arranca en el primero', () => {
    const w = montar()
    expect(w.findAll('[data-testid="muestreo"]').map((b) => b.text())).toEqual(['Cuentas por cobrar', 'Inventarios'])
    expect(w.find('[data-test="paso-poblacion"]').exists()).toBe(true)
  })

  it('al elegir uno con sorteo, va directo al resultado', async () => {
    const w = montar()
    await w.findAll('[data-testid="muestreo"]')[1]!.trigger('click')
    await resolver()
    expect(w.find('[data-test="paso-resultado"]').exists()).toBe(true)
  })

  it('con cambios pendientes, cambiar de muestreo pregunta antes', async () => {
    hayCambios.mockReturnValue(true)
    const w = montar()
    await w.findAll('[data-testid="muestreo"]')[1]!.trigger('click')
    await resolver()
    expect(requireConfirm).toHaveBeenCalledOnce()
    expect(w.find('[data-test="paso-poblacion"]').exists()).toBe(true)
  })

  it('crea un muestreo nuevo con el nombre que se escribe', async () => {
    crearMuestreo.mockResolvedValue({ id: 3, nombre: 'Proveedores' })
    const w = mount(MuestreoPanel, { props: { faseId: 1 }, attachTo: document.body })
    await w.find('[data-testid="nuevo-muestreo"]').trigger('click')
    await nextTick()
    const campo = document.body.querySelector('#nombreMuestreo') as HTMLInputElement
    campo.value = 'Proveedores'
    campo.dispatchEvent(new Event('input'))
    await nextTick()
    ;(document.body.querySelector('.p-dialog form') as HTMLFormElement).dispatchEvent(new Event('submit'))
    await resolver()
    expect(crearMuestreo).toHaveBeenCalledWith('Proveedores')
    w.unmount()
  })

  // Pedido de auditoría (2026-09-30): el nombre lo escribe quien crea el muestreo, aunque sea el primero.
  it('el nombre del muestreo nuevo arranca vacío, también el del primero', async () => {
    const antes = lista.value
    lista.value = []
    const w = mount(MuestreoPanel, { props: { faseId: 1 }, attachTo: document.body })
    await w.find('[data-testid="nuevo-muestreo"]').trigger('click')
    await nextTick()
    const campo = document.body.querySelector('#nombreMuestreo') as HTMLInputElement
    expect(campo.value).toBe('')
    expect(campo.placeholder).toBe('')
    w.unmount()
    lista.value = antes
  })

  // Pedido de auditoría (2026-09-30): sin referencias a otras herramientas, breve.
  it('sin muestreos, el aviso es breve y no menciona IDEA', () => {
    const antes = lista.value
    lista.value = []
    const w = montar()
    expect(w.text()).toContain('Crea un muestreo por cada población que vayas a examinar.')
    expect(w.text()).not.toContain('IDEA')
    lista.value = antes
  })
})
