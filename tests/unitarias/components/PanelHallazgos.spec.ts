import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { ref } from 'vue'
import { flushPromises, mount, type VueWrapper } from '@vue/test-utils'
import type { EstadoHallazgo, Hallazgo } from '@/api/hallazgos'

/**
 * La revisión de los hallazgos (V64, P5 de la presentación del 2026-10-13): el estado en palabras, quién lo revisó y
 * por qué se rechazó; solo los revisores revisan, con la versión que leyeron; rechazar exige motivo; un rechazado queda
 * como registro (sin editar ni borrar); editar manda la versión.
 */
const hallazgos = ref<Hallazgo[]>([])
const actualizar = vi.fn<(v: unknown) => Promise<unknown>>()
const revisar = vi.fn<(v: { id: number; version: string; motivo?: string }) => Promise<unknown>>()
const mutacion = (fn: (v: never) => Promise<unknown>) => ({
  mutateAsync: fn,
  isPending: ref(false),
  variables: ref(undefined),
})
vi.mock('@/composables/useHallazgos', () => ({
  useHallazgos: () => ({ data: hallazgos, isPending: ref(false), isError: ref(false) }),
  useCrearHallazgo: () => mutacion(vi.fn<() => Promise<unknown>>() as never),
  useActualizarHallazgo: () => mutacion(actualizar as never),
  useBorrarHallazgo: () => mutacion(vi.fn<() => Promise<unknown>>() as never),
  useRevisarHallazgo: () => mutacion(revisar as never),
}))
vi.mock('@/composables/useProyectos', () => ({
  useMiembros: () => ({ data: ref([{ usuarioId: 1, nombre: 'Ana Quispe' }]) }),
}))
vi.mock('primevue/useconfirm', () => ({ useConfirm: () => ({ require: vi.fn<() => void>() }) }))
vi.mock('@/lib/errores', () => ({ mostrarError: vi.fn<() => void>(), mensajeError: () => '' }))
vi.mock('@/lib/toast', () => ({ toastExito: vi.fn<() => void>() }))

const PanelHallazgos = (await import('@/components/proyecto/PanelHallazgos.vue')).default

const hallazgo = (id: number, estado: EstadoHallazgo): Hallazgo => ({
  id,
  proyectoId: 7,
  condicion: `Condición ${id}`,
  criterio: null,
  causa: null,
  efecto: null,
  recomendacion: null,
  impacto: null,
  debilidadControlInterno: false,
  estado,
  motivoRechazo: estado === 'RECHAZADO' ? 'Es una política, no un hallazgo' : null,
  revisadoPor: estado === 'PENDIENTE' ? null : 9,
  revisadoPorNombre: estado === 'PENDIENTE' ? null : 'Bruno Gerente',
  revisadoEn: estado === 'PENDIENTE' ? null : '2026-10-15T15:00:00Z',
  creadoPor: 1,
  creadoEn: '2026-10-15T10:00:00Z',
  version: `v${id}`,
  archivos: [],
})

let w: VueWrapper | null = null
const montar = (props: Record<string, unknown> = {}) => {
  w = mount(PanelHallazgos, {
    props: { proyectoId: 7, puedeEditar: true, puedeRevisar: true, ...props },
    attachTo: document.body,
    // Los archivos (V65) tienen su propio test.
    global: { directives: { tooltip: {} }, stubs: { ArchivosHallazgo: true } },
  })
  return w
}
const revision = (id: number) => w!.find(`[data-testid="revision-hallazgo-${id}"]`)

beforeEach(() => {
  hallazgos.value = [hallazgo(3, 'PENDIENTE'), hallazgo(2, 'RECHAZADO'), hallazgo(1, 'ACEPTADO')]
  actualizar.mockReset().mockResolvedValue({})
  revisar.mockReset().mockResolvedValue({})
})
afterEach(() => {
  w?.unmount()
  w = null
})

describe('PanelHallazgos · revisión', () => {
  it('el estado en palabras, el resumen, y quién revisó con el motivo del rechazo', () => {
    montar()
    expect(w!.find('[data-testid="resumen-revision"]').text()).toBe('1 aceptado · 1 rechazado · 1 pendiente')
    expect(revision(3).find('[data-testid="estado-hallazgo"]').text()).toBe('Pendiente de revisión')
    expect(revision(2).find('[data-testid="firma-hallazgo"]').text()).toContain('Rechazado por Bruno Gerente')
    expect(revision(2).find('[data-testid="motivo-hallazgo"]').text()).toBe('Motivo: Es una política, no un hallazgo')
    expect(revision(1).find('[data-testid="firma-hallazgo"]').text()).toContain('Aceptado por Bruno Gerente')
  })

  it('un rechazado queda como registro: sin editar ni borrar, pero se puede aceptar', () => {
    montar()
    const fichas = w!.findAll('[data-testid="hallazgo"]')
    const rechazada = fichas.find((f) => f.text().includes('Condición 2'))!
    expect(rechazada.find('[aria-label="Editar hallazgo"]').exists()).toBe(false)
    expect(rechazada.find('[aria-label="Eliminar hallazgo"]').exists()).toBe(false)
    expect(revision(2).find('[data-testid="aceptar-hallazgo"]').exists()).toBe(true)
    expect(revision(2).find('[data-testid="rechazar-hallazgo"]').exists()).toBe(false)
  })

  it('aceptar manda la versión; quien no revisa no ve los botones', async () => {
    montar()
    await revision(3).find('[data-testid="aceptar-hallazgo"]').trigger('click')
    expect(revisar).toHaveBeenCalledWith({ id: 3, version: 'v3' })
    w!.unmount()
    montar({ puedeRevisar: false })
    expect(w!.find('[data-testid="aceptar-hallazgo"]').exists()).toBe(false)
  })

  it('rechazar exige un motivo y lo manda con la versión', async () => {
    montar()
    await revision(1).find('[data-testid="rechazar-hallazgo"]').trigger('click')
    await flushPromises()
    const confirmar = document.body.querySelector<HTMLButtonElement>('[data-testid="confirmar-rechazo-hallazgo"]')!
    confirmar.click()
    await flushPromises()
    expect(revisar).not.toHaveBeenCalled()
    expect(document.body.textContent).toContain('Escribe por qué se rechaza el hallazgo.')
    const motivo = document.body.querySelector<HTMLTextAreaElement>('#motivo-rechazo-hallazgo')!
    motivo.value = '  Duplica el hallazgo 2  '
    motivo.dispatchEvent(new Event('input'))
    confirmar.click()
    await flushPromises()
    expect(revisar).toHaveBeenCalledWith({ id: 1, version: 'v1', motivo: 'Duplica el hallazgo 2' })
  })
})

describe('PanelHallazgos · impacto y debilidad de control interno (V67)', () => {
  it('la ficha los muestra solo si se indicaron', () => {
    hallazgos.value = [{ ...hallazgo(3, 'PENDIENTE'), impacto: 'ALTO', debilidadControlInterno: true }, hallazgo(2, 'PENDIENTE')]
    montar()
    const [conClasificacion, sinClasificacion] = w!.findAll('[data-testid="hallazgo"]')
    expect(conClasificacion!.find('[data-testid="impacto-hallazgo"]').text()).toBe('Impacto alto')
    expect(conClasificacion!.find('[data-testid="debilidad-hallazgo"]').text()).toBe('Debilidad de control interno')
    expect(sinClasificacion!.find('[data-testid="impacto-hallazgo"]').exists()).toBe(false)
    expect(sinClasificacion!.find('[data-testid="debilidad-hallazgo"]').exists()).toBe(false)
  })

  it('editar manda los dos con el texto y la versión', async () => {
    hallazgos.value = [{ ...hallazgo(3, 'ACEPTADO'), impacto: 'MEDIO', debilidadControlInterno: true }]
    montar()
    await w!.find('[aria-label="Editar hallazgo"]').trigger('click')
    await flushPromises()
    document.body.querySelector<HTMLFormElement>('form')!.dispatchEvent(new Event('submit'))
    await flushPromises()
    expect(actualizar).toHaveBeenCalledWith({
      id: 3,
      body: expect.objectContaining({ condicion: 'Condición 3', impacto: 'MEDIO', debilidadControlInterno: true, version: 'v3' }),
    })
  })
})
