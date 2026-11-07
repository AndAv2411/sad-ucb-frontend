import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { ref } from 'vue'
import { flushPromises, mount, type VueWrapper } from '@vue/test-utils'
import type { CicloAuditoria } from '@/api/ciclos'

/**
 * El entendimiento de un ciclo en la 3.2 (V70, NIA 315): se carga de lo guardado, guarda solo si cambió, manda la
 * versión que se leyó, avisa del conflicto y, bloqueado, se lee sin poder cambiarse.
 */
const guardar = vi.fn<(v: unknown) => Promise<unknown>>()
vi.mock('@/composables/useFlujogramas', () => ({
  useGuardarEntendimiento: () => ({ mutateAsync: guardar, isPending: ref(false) }),
}))
const esConflicto = vi.fn<(e: unknown) => boolean>()
vi.mock('@/lib/errores', () => ({ esConflictoDeEdicion: (e: unknown) => esConflicto(e), mostrarError: vi.fn<() => void>() }))
vi.mock('@/lib/toast', () => ({ toastExito: vi.fn<() => void>() }))

const EntendimientoCiclo = (await import('@/components/fase/EntendimientoCiclo.vue')).default

const ciclo = (extra: Partial<CicloAuditoria> = {}): CicloAuditoria => ({
  id: 4,
  proyectoId: 7,
  nombre: 'Ventas',
  descripcion: null,
  creadoEn: '2026-11-01T10:00:00Z',
  narrativaProceso: 'El vendedor factura y caja cobra',
  pruebaRecorrido: null,
  entendimientoVersion: 'v1',
  ...extra,
})

let w: VueWrapper | null = null
const montar = (props: Record<string, unknown> = {}) => {
  w = mount(EntendimientoCiclo, { props: { faseId: 32, ciclo: ciclo(), ...props } })
  return w
}
const boton = () => w!.find('[data-testid="guardar-entendimiento-4"]')

beforeEach(() => {
  guardar.mockReset().mockResolvedValue({})
  esConflicto.mockReset().mockReturnValue(false)
})
afterEach(() => {
  w?.unmount()
  w = null
})

describe('EntendimientoCiclo', () => {
  it('carga lo guardado y solo deja guardar si algo cambió', async () => {
    montar()
    expect((w!.find('#narrativaProceso-4').element as HTMLTextAreaElement).value).toBe('El vendedor factura y caja cobra')
    expect(boton().attributes('disabled')).toBeDefined()
    await w!.find('#pruebaRecorrido-4').setValue('Factura 1520')
    expect(boton().attributes('disabled')).toBeUndefined()
    expect(w!.text()).toContain('el flujograma vuelve a revisión')
  })

  it('manda los textos sin espacios de más, los vacíos en null, con la versión leída', async () => {
    montar()
    await w!.find('#narrativaProceso-4').setValue('   ')
    await w!.find('#pruebaRecorrido-4').setValue('  Factura 1520  ')
    await boton().trigger('click')
    await flushPromises()
    expect(guardar).toHaveBeenCalledWith({
      cicloId: 4,
      body: { narrativaProceso: null, pruebaRecorrido: 'Factura 1520', version: 'v1' },
    })
  })

  it('un conflicto de edición se avisa en el propio bloque', async () => {
    guardar.mockRejectedValue(new Error('409'))
    esConflicto.mockReturnValue(true)
    montar()
    await w!.find('#pruebaRecorrido-4').setValue('Otra')
    await boton().trigger('click')
    await flushPromises()
    expect(w!.find('[data-testid="conflicto-entendimiento"]').exists()).toBe(true)
  })

  it('bloqueado se lee sin botón; sin nada escrito, lo dice', () => {
    montar({ bloqueado: true })
    expect(boton().exists()).toBe(false)
    expect(w!.find('#narrativaProceso-4').attributes('disabled')).toBeDefined()
    w!.unmount()
    montar({ bloqueado: true, ciclo: ciclo({ narrativaProceso: null }) })
    expect(w!.find('[data-testid="entendimiento-vacio"]').exists()).toBe(true)
  })
})
