import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { ref } from 'vue'
import { flushPromises, mount, type VueWrapper } from '@vue/test-utils'
import type { EstadoFlujograma, FlujogramaCiclo } from '@/api/flujogramas'

/**
 * La revisión del flujograma de un ciclo de la 3.2 (V63, P8): el estado en palabras, quién lo revisó y por qué se
 * rechazó; solo los revisores revisan, se mandan los archivos que se ven, y rechazar exige motivo.
 */
const revisar = vi.fn<(v: { cicloId: number; evidenciaIds: number[]; motivo?: string }) => Promise<unknown>>()
vi.mock('@/composables/useFlujogramas', () => ({
  useRevisarFlujograma: () => ({ mutateAsync: revisar, isPending: ref(false), variables: ref(undefined) }),
}))
vi.mock('@/lib/errores', () => ({ mostrarError: vi.fn<() => void>() }))
vi.mock('@/lib/toast', () => ({ toastExito: vi.fn<() => void>() }))

const RevisionFlujograma = (await import('@/components/fase/RevisionFlujograma.vue')).default

const revision = (estado: EstadoFlujograma): FlujogramaCiclo => ({
  cicloId: 3,
  cicloNombre: 'Ventas',
  evidenciaIds: [11, 12],
  estado,
  motivo: estado === 'RECHAZADO' ? 'No muestra quién autoriza' : null,
  revisadoPor: estado === 'PENDIENTE' ? null : 9,
  revisadoPorNombre: estado === 'PENDIENTE' ? null : 'Bruno Gerente',
  revisadoEn: estado === 'PENDIENTE' ? null : '2026-10-15T15:00:00Z',
})

let w: VueWrapper | null = null
const montar = (estado: EstadoFlujograma, props: Record<string, unknown> = {}) => {
  w = mount(RevisionFlujograma, {
    props: {
      faseId: 5,
      ciclo: { id: 3, nombre: 'Ventas' },
      evidenciaIds: [11, 12],
      revision: revision(estado),
      puedeRevisar: true,
      ...props,
    },
    attachTo: document.body,
  })
  return w
}

beforeEach(() => {
  revisar.mockReset().mockResolvedValue({})
})
afterEach(() => {
  w?.unmount()
  w = null
})

describe('RevisionFlujograma', () => {
  it('pendiente: lo dice, y el revisor lo aprueba con los archivos que ve', async () => {
    const w = montar('PENDIENTE')
    expect(w.find('[data-testid="estado-flujograma"]').text()).toBe('Pendiente de revisión')
    expect(w.text()).toContain('Espera la revisión')
    await w.find('[data-testid="aprobar-flujograma"]').trigger('click')
    // Sin entendimiento escrito, la versión va en null (V70): el servidor no la compara.
    expect(revisar).toHaveBeenCalledWith({ cicloId: 3, evidenciaIds: [11, 12], entendimientoVersion: null })
  })

  it('rechazado: quién y por qué, y se puede aprobar directamente pero no volver a rechazar', () => {
    const w = montar('RECHAZADO')
    expect(w.find('[data-testid="firma-flujograma"]').text()).toContain('Rechazado por Bruno Gerente')
    expect(w.find('[data-testid="motivo-flujograma"]').text()).toBe('Motivo: No muestra quién autoriza')
    expect(w.find('[data-testid="aprobar-flujograma"]').exists()).toBe(true)
    expect(w.find('[data-testid="rechazar-flujograma"]').exists()).toBe(false)
  })

  it('quien no revisa, o con la 3.2 revisada, solo lo ve', () => {
    expect(montar('PENDIENTE', { puedeRevisar: false }).find('[data-testid="aprobar-flujograma"]').exists()).toBe(false)
    w?.unmount()
    expect(montar('APROBADO', { bloqueado: true }).find('[data-testid="rechazar-flujograma"]').exists()).toBe(false)
  })

  it('rechazar exige un motivo y lo manda sin espacios de más', async () => {
    const w = montar('APROBADO')
    await w.find('[data-testid="rechazar-flujograma"]').trigger('click')
    await flushPromises()
    const confirmar = document.body.querySelector<HTMLButtonElement>('[data-testid="confirmar-rechazo-flujograma"]')!
    confirmar.click()
    await flushPromises()
    expect(revisar).not.toHaveBeenCalled()
    expect(document.body.textContent).toContain('Escribe por qué se rechaza el flujograma.')

    const motivo = document.body.querySelector<HTMLTextAreaElement>('#motivo-flujograma-3')!
    motivo.value = '  Falta el ciclo de cobranza  '
    motivo.dispatchEvent(new Event('input'))
    confirmar.click()
    await flushPromises()
    expect(revisar).toHaveBeenCalledWith({
      cicloId: 3,
      evidenciaIds: [11, 12],
      motivo: 'Falta el ciclo de cobranza',
      entendimientoVersion: null,
    })
  })

  it('sin la revisión cargada no muestra nada', () => {
    expect(montar('PENDIENTE', { revision: undefined }).find('.revision-flujograma').exists()).toBe(false)
  })
})
