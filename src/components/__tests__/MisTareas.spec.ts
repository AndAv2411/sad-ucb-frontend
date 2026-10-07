import { beforeEach, describe, expect, it, vi } from 'vitest'
import { ref } from 'vue'
import { flushPromises, mount, RouterLinkStub } from '@vue/test-utils'
import type { Nota } from '@/api/notas'

/** «Mis tareas» en el panel (B5, V49): las abiertas que recibí, con su sub-fase, y marcarlas como listas desde acá. */
const tareas = ref<Nota[]>([])
const marcar = vi.fn<(v: { id: number; lista: boolean }) => Promise<unknown>>()
vi.mock('@/composables/useNotas', () => ({
  useMisTareas: () => ({ data: tareas, isPending: ref(false), isError: ref(false) }),
  useMarcarNotaLista: () => ({ mutateAsync: (v: { id: number; lista: boolean }) => marcar(v), isPending: ref(false), variables: ref(undefined) }),
}))
vi.mock('@/lib/toast', () => ({ toastExito: vi.fn<() => void>() }))
// «Hoy» fijo, para que «vencida» no dependa del día en que corre el test.
vi.mock('@/lib/fecha', async (original) => ({ ...(await original<typeof import('@/lib/fecha')>()), hoy: () => new Date(2026, 9, 6) }))

const MisTareas = (await import('@/components/dashboard/MisTareas.vue')).default

let siguiente = 1
const tarea = (extra: Partial<Nota> = {}): Nota => ({
  id: siguiente++,
  faseId: 30,
  autorId: 2,
  autorNombre: 'Bruno Gerente',
  destinatarioId: 1,
  destinatarioNombre: 'Ana Quispe',
  texto: 'Revisa la materialidad',
  fechaLimite: null,
  lista: false,
  listaEn: null,
  creadaEn: '2026-10-06T10:00:00Z',
  version: 'v1',
  escritaPorMi: false,
  paraMi: true,
  proyectoId: 7,
  proyectoNombre: 'Auditoría Altiplano',
  faseCodigo: '4.1',
  faseNombre: 'Materialidad',
  historial: [],
  ...extra,
})
const montar = (props = {}) => mount(MisTareas, { props, global: { stubs: { RouterLink: RouterLinkStub } } })

beforeEach(() => {
  tareas.value = []
  marcar.mockReset().mockResolvedValue({})
})

describe('MisTareas', () => {
  it('cada tarea lleva a su sub-fase y dice de dónde viene y cuándo vence', () => {
    tareas.value = [tarea({ id: 1, fechaLimite: '2026-10-01' }), tarea({ id: 2 })]
    const w = montar()
    expect(w.find('[data-testid="resumen-tareas"]').text()).toBe('2 pendientes · 1 vencida')
    const primera = w.find('[data-testid="tarea-1"]')
    expect(primera.text()).toContain('Auditoría Altiplano · 4.1 Materialidad · de Bruno Gerente')
    expect(primera.find('[data-testid="vence"]').text()).toBe('Venció el 01/10/2026')
    expect(primera.classes()).toContain('nota-vencida')
    expect(w.findComponent(RouterLinkStub).props('to')).toEqual({ name: 'fase', params: { id: 7, faseId: 30 } })
  })

  it('una nota personal no dice «de»', () => {
    tareas.value = [tarea({ escritaPorMi: true })]
    expect(montar().text()).not.toContain(' · de ')
  })

  /** V51: quien la tiene ve por qué se la devolvieron sin entrar a la sub-fase. */
  it('una tarea devuelta muestra el motivo', () => {
    const devuelta = { tipo: 'DEVUELTA', motivo: 'Falta la ASFI', deNombre: 'Ana', aNombre: 'Ana', actorNombre: 'Bruno Gerente', creadoEn: '2026-10-06T16:00:00Z' } as const
    tareas.value = [tarea({ id: 8, historial: [devuelta] }), tarea({ id: 9 })]
    const w = montar()
    expect(w.find('[data-testid="tarea-8"] [data-testid="devuelta"]').text()).toBe('Devuelta: Falta la ASFI')
    expect(w.find('[data-testid="tarea-9"] [data-testid="devuelta"]').exists()).toBe(false)
  })

  it('se marca como lista desde el panel', async () => {
    tareas.value = [tarea({ id: 5 })]
    const w = montar()
    await w.find('[data-testid="tarea-lista"]').trigger('click')
    await flushPromises()
    expect(marcar).toHaveBeenCalledWith({ id: 5, lista: true })
  })

  it('muestra las primeras y deja ver el resto', async () => {
    tareas.value = Array.from({ length: 8 }, () => tarea())
    const w = montar({ maximo: 6 })
    expect(w.findAll('li.tarea')).toHaveLength(6)
    const boton = w.findAll('button').find((b) => b.text() === 'Ver las 2 restantes')!
    await boton.trigger('click')
    expect(w.findAll('li.tarea')).toHaveLength(8)
  })

  it('sin tareas, lo dice', () => {
    expect(montar().text()).toContain('No tienes tareas pendientes')
  })
})
