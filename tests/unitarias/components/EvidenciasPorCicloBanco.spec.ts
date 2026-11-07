import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { ref } from 'vue'
import { flushPromises, mount, type VueWrapper } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import type { PreguntaCuestionario } from '@/api/preguntasCuestionario'

/**
 * La 3.1 con el banco de preguntas (V57, V58): el aviso destacado del banco, un solo popup para toda la sub-fase (sin
 * destino desde el aviso, con el del ciclo desde su botón) y la sección «Preguntas sin ciclo». En la 3.2, nada de eso.
 */
const ciclos = ref([{ id: 3, proyectoId: 1, nombre: 'Ventas', descripcion: null }])
const preguntas = ref<PreguntaCuestionario[]>([])
const mutacion = () => ({ mutateAsync: vi.fn<() => Promise<unknown>>(), isPending: ref(false) })
const consulta = <T>(data: T) => ({ data: ref(data), isPending: ref(false), isError: ref(false), isSuccess: ref(true) })

vi.mock('@/composables/useCiclos', () => ({
  useCiclos: () => ({ data: ciclos, isPending: ref(false), isError: ref(false) }),
  useCrearCiclo: mutacion,
  useActualizarCiclo: mutacion,
  useBorrarCiclo: mutacion,
}))
vi.mock('@/composables/useEvidencias', () => ({
  useEvidencias: () => consulta([]),
  useSubirEvidencia: mutacion,
  useBorrarEvidencia: mutacion,
}))
vi.mock('@/composables/usePreguntasCuestionario', () => ({
  CLAVE_PREGUNTAS: ['preguntas-cuestionario'],
  usePreguntasCuestionario: () => ({ data: preguntas, isPending: ref(false), isError: ref(false), isSuccess: ref(true) }),
  useCrearPregunta: mutacion,
  useEditarPregunta: mutacion,
  useBorrarPregunta: mutacion,
  useAprobarPregunta: mutacion,
  useRechazarPregunta: mutacion,
  useAgregarDesdeBanco: mutacion,
  // Secciones y orden (V61): acá no se prueban; cada bloque de preguntas las pide igual.
  useSeccionesCuestionario: () => consulta([]),
  useCrearSeccion: mutacion,
  useRenombrarSeccion: mutacion,
  useBorrarSeccion: mutacion,
  useOrdenarCiclo: () => ({ mutate: vi.fn<() => void>(), isPending: ref(false) }),
}))
vi.mock('@/composables/useBancoPreguntas', () => ({ useBancoPreguntas: () => consulta([]) }))
vi.mock('@/composables/useFlujogramas', () => ({
  useFlujogramas: () => consulta([]),
  useRevisarFlujograma: mutacion,
  useGuardarEntendimiento: mutacion,
}))
vi.mock('@/composables/useFases', () => ({ useIndiceFases: () => consulta([]) }))
vi.mock('@/composables/useProyectos', () => ({ useMiembros: () => consulta([]) }))
vi.mock('@tanstack/vue-query', async (original) => ({
  ...(await original<typeof import('@tanstack/vue-query')>()),
  useQueryClient: () => ({ invalidateQueries: vi.fn<() => Promise<void>>() }),
}))

const EvidenciasPorCiclo = (await import('@/components/fase/EvidenciasPorCiclo.vue')).default
const AgregarDesdeBanco = (await import('@/components/fase/AgregarDesdeBanco.vue')).default

const pregunta = (id: number, cicloId: number | null): PreguntaCuestionario =>
  ({
    id,
    faseId: 31,
    cicloId,
    cicloNombre: cicloId ? 'Ventas' : null,
    texto: `¿Pregunta ${id}?`,
    bancoPreguntaId: null,
    estado: 'PENDIENTE',
    motivoRechazo: null,
    revisadoPor: null,
    revisadoPorNombre: null,
    revisadoEn: null,
    creadoPor: 1,
    creadoPorNombre: 'Ana Quispe',
    creadoEn: '2026-10-09T10:00:00Z',
    version: `v${id}`,
  }) as PreguntaCuestionario

let w: VueWrapper | null = null
const montar = (props: Record<string, unknown> = {}) => {
  w = mount(EvidenciasPorCiclo, {
    props: { proyectoId: 1, faseId: 31, contexto: 'CUESTIONARIO_CI', ...props },
    attachTo: document.body,
    global: { directives: { tooltip: {} } },
  })
  return w
}

beforeEach(() => {
  setActivePinia(createPinia())
  document.body.innerHTML = ''
  ciclos.value = [{ id: 3, proyectoId: 1, nombre: 'Ventas', descripcion: null }]
  preguntas.value = []
})
afterEach(() => {
  w?.unmount()
  w = null
})

describe('EvidenciasPorCiclo · banco de preguntas', { timeout: 20_000 }, () => {
  it('el aviso del banco abre el popup sin destino; el botón de un ciclo, con ese ciclo', async () => {
    const w = montar()
    expect(w.find('[data-testid="aviso-banco"]').text()).toContain('Banco de preguntas de control interno')
    await w.find('[data-testid="abrir-banco"]').trigger('click')
    await flushPromises()
    const popup = w.findComponent(AgregarDesdeBanco)
    expect(popup.props('visible')).toBe(true)
    expect(popup.props('destinoInicial')).toBeUndefined()
    expect(popup.props('ciclos')).toEqual([{ id: 3, nombre: 'Ventas' }])

    popup.vm.$emit('update:visible', false)
    await flushPromises()
    await w.find('[data-testid="abrir-desde-banco"]').trigger('click')
    await flushPromises()
    expect(popup.props('destinoInicial')).toBe(3)
  })

  it('las preguntas sin ciclo van en su sección, aparte de las del ciclo', () => {
    preguntas.value = [pregunta(1, 3), pregunta(2, null)]
    const w = montar()
    const seccion = w.find('[data-testid="seccion-sin-ciclo"]')
    expect(seccion.text()).toContain('Preguntas sin ciclo (1)')
    expect(seccion.text()).toContain('¿Pregunta 2?')
    expect(seccion.text()).not.toContain('¿Pregunta 1?')
  })

  it('sin ciclos en el proyecto, se puede escribir sin ciclo y abrir el banco', () => {
    ciclos.value = []
    const w = montar()
    expect(w.find('[data-testid="aviso-banco"]').exists()).toBe(true)
    expect(w.find('[data-testid="seccion-sin-ciclo"] [data-testid="nueva-pregunta"]').exists()).toBe(true)
  })

  it('con la sub-fase firmada, sin aviso; la sección solo si hay preguntas sin ciclo', () => {
    expect(montar({ bloqueado: true }).find('[data-testid="seccion-sin-ciclo"]').exists()).toBe(false)
    w!.unmount()
    preguntas.value = [pregunta(2, null)]
    const otra = montar({ bloqueado: true })
    expect(otra.find('[data-testid="aviso-banco"]').exists()).toBe(false)
    expect(otra.find('[data-testid="seccion-sin-ciclo"]').exists()).toBe(true)
  })

  it('en la 3.2 no hay banco ni preguntas sin ciclo', () => {
    preguntas.value = [pregunta(2, null)]
    const w = montar({ contexto: 'FLUJOGRAMA', faseId: 32 })
    expect(w.find('[data-testid="aviso-banco"]').exists()).toBe(false)
    expect(w.find('[data-testid="seccion-sin-ciclo"]').exists()).toBe(false)
  })
})

// Piloto, 2026-10-22: en el celular el editor de draw.io no se puede usar bien; ahí se pide la foto del flujograma.
describe('EvidenciasPorCiclo · editor de flujogramas según la pantalla', { timeout: 20_000 }, () => {
  const pantalla = (celular: boolean) =>
    vi.spyOn(window, 'matchMedia').mockImplementation(
      (query) =>
        ({
          matches: query.includes('max-width') ? celular : false,
          media: query,
          addEventListener: vi.fn<() => void>(),
          removeEventListener: vi.fn<() => void>(),
        }) as unknown as MediaQueryList,
    )
  afterEach(() => vi.restoreAllMocks())

  it('en la computadora, el botón para dibujar', () => {
    pantalla(false)
    const w = montar({ contexto: 'FLUJOGRAMA', faseId: 32 })
    expect(w.find('[data-testid="dibujar-flujograma"]').exists()).toBe(true)
    expect(w.find('[data-testid="flujograma-en-celular"]').exists()).toBe(false)
  })

  it('en el celular, la indicación de subir una foto en lugar del editor', () => {
    pantalla(true)
    const w = montar({ contexto: 'FLUJOGRAMA', faseId: 32 })
    expect(w.find('[data-testid="dibujar-flujograma"]').exists()).toBe(false)
    expect(w.find('[data-testid="flujograma-en-celular"]').text()).toContain('sube una foto del flujograma')
  })

  it('con la sub-fase firmada, ni el botón ni la indicación', () => {
    pantalla(true)
    const w = montar({ contexto: 'FLUJOGRAMA', faseId: 32, bloqueado: true })
    expect(w.find('[data-testid="flujograma-en-celular"]').exists()).toBe(false)
  })
})
