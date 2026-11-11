import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { ref } from 'vue'
import { flushPromises, mount, type VueWrapper } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import type { Evaluacion } from '@/api/evaluaciones'

/**
 * La evaluación del equipo con la rúbrica (V73): el desglose en la lista, la suma en vivo en el diálogo y los cuatro
 * puntajes en lo que se manda. Una evaluación anterior, sin puntajes, se sigue viendo con su nota.
 */
const evaluaciones = ref<Evaluacion[]>([])
const guardar = vi.fn<(v: unknown) => Promise<unknown>>()
vi.mock('@/composables/useEvaluaciones', () => ({
  useEvaluaciones: () => ({ data: evaluaciones, isError: ref(false), error: ref(null) }),
  useGuardarEvaluacion: () => ({ mutateAsync: guardar, isPending: ref(false) }),
}))
vi.mock('@/composables/useProyectos', () => ({
  useMiembros: () => ({
    data: ref([
      { usuarioId: 1, nombre: 'Docente', email: 'd@ucb.edu.bo', rol: 'GERENTE' },
      { usuarioId: 2, nombre: 'Ana Quispe', email: 'a@ucb.edu.bo', rol: 'SENIOR' },
      { usuarioId: 3, nombre: 'Luis Mamani', email: 'l@ucb.edu.bo', rol: 'JUNIOR' },
    ]),
  }),
}))
vi.mock('@/lib/toast', () => ({ toastExito: vi.fn<() => void>() }))

const PanelEvaluaciones = (await import('@/components/proyecto/PanelEvaluaciones.vue')).default
const { useAuthStore } = await import('@/stores/auth')

let w: VueWrapper | null = null
beforeEach(() => {
  setActivePinia(createPinia())
  useAuthStore().$patch({ usuario: { id: 1 } } as never)
  evaluaciones.value = [
    {
      id: 9, proyectoId: 5, usuarioId: 2, evaluadoPor: 1, nota: 82.5,
      puntajes: { conocimiento: 25, papeles: 20, equipo: 22.5, plazos: 15 },
      comentario: null, creadoEn: '2026-11-11T14:00:00Z',
    },
    { id: 10, proyectoId: 5, usuarioId: 3, evaluadoPor: 1, nota: 70, puntajes: null, comentario: null, creadoEn: '2026-11-01T14:00:00Z' },
  ]
  guardar.mockReset().mockResolvedValue({})
})
afterEach(() => {
  w?.unmount()
  w = null
  document.body.innerHTML = ''
})

const montar = () => {
  w = mount(PanelEvaluaciones, { props: { proyectoId: 5 }, attachTo: document.body })
  return w
}
const cuerpo = () => document.body

describe('PanelEvaluaciones', () => {
  it('muestra el desglose de la rúbrica; una nota anterior, sola', () => {
    montar()
    const desgloses = w!.findAll('[data-testid="desglose-rubrica"]')
    expect(desgloses).toHaveLength(1)
    expect(desgloses[0]!.text().replace(/\s+/g, ' ')).toBe('Conocimiento 25 · Papeles 20 · Equipo 22,5 · Plazos 15')
    expect(w!.text()).toContain('82,5 / 100')
    expect(w!.text()).toContain('70 / 100')
  })

  it('el diálogo trae los puntajes, suma en vivo y manda los cuatro', async () => {
    montar()
    await w!.findAll('button').find((b) => b.text() === 'Cambiar')!.trigger('click')
    await flushPromises()
    expect(cuerpo().querySelector('[data-testid="nota-rubrica"]')!.textContent!.replace(/\s+/g, ' ')).toContain('82,5 / 100')
    cuerpo().querySelector('form')!.dispatchEvent(new Event('submit'))
    await flushPromises()
    expect(guardar).toHaveBeenCalledWith({
      usuarioId: 2,
      puntajes: { conocimiento: 25, papeles: 20, equipo: 22.5, plazos: 15 },
      comentario: null,
    })
  })

  it('sin los cuatro puntajes no se guarda, y el error va junto al criterio', async () => {
    montar()
    await w!.findAll('button').filter((b) => b.text() === 'Cambiar')[1]!.trigger('click')
    await flushPromises()
    expect(cuerpo().querySelector('[data-testid="nota-rubrica"]')!.textContent).toContain('—')
    cuerpo().querySelector('form')!.dispatchEvent(new Event('submit'))
    await flushPromises()
    expect(guardar).not.toHaveBeenCalled()
    expect(cuerpo().textContent).toContain('Escribe un puntaje del 0 al 25')
  })
})
