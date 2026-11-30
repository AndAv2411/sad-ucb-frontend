import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { ref } from 'vue'
import { flushPromises, mount, type VueWrapper } from '@vue/test-utils'
import type { LlenadoCuestionario, PreguntaCuestionario, SeccionCuestionario } from '@/api/preguntasCuestionario'

/**
 * El llenado del cuestionario de la 3.1 (V62, P7): solo las aprobadas, numeradas sin las pendientes y agrupadas por
 * sección; elegir una respuesta la manda; las observaciones se guardan al dejar el campo con su versión; se descarga; y
 * con la sub-fase revisada todo se lee y nada se escribe.
 */
const fase = ref<{ codigo: string; estado: string | null } | undefined>({ codigo: '3.1', estado: 'EN_PROCESO' })
const preguntas = ref<PreguntaCuestionario[]>([])
const secciones = ref<SeccionCuestionario[]>([])
const llenado = ref<LlenadoCuestionario>({ respuestas: [], observaciones: [] })
const responder = vi.fn<(v: unknown, opciones?: unknown) => void>()
const guardarObservacion = vi.fn<(v: unknown) => Promise<unknown>>()
const descargarLlenado = vi.fn<(faseId: number, cicloId?: number) => Promise<void>>()
const reemplazar = vi.fn<(destino: unknown) => Promise<void>>()
const consulta = <T>(data: T) => ({
  data,
  isPending: ref(false),
  isError: ref(false),
  isFetching: ref(false),
  error: ref(null),
  refetch: vi.fn<() => void>(),
})

vi.mock('vue-router', () => ({
  useRoute: () => ({ query: {} }),
  useRouter: () => ({ replace: reemplazar, push: vi.fn<() => void>() }),
}))
vi.mock('@/composables/useFases', () => ({ useFase: () => consulta(fase) }))
vi.mock('@/composables/useProyectos', () => ({ useRolEnProyecto: () => ({ rol: ref('SENIOR') }) }))
vi.mock('@/composables/usePermisos', () => ({ usePermisos: () => ({ soloLecturaPorAdministracion: ref(false) }) }))
vi.mock('@/composables/useCiclos', () => ({ useCiclos: () => consulta(ref([{ id: 3, nombre: 'Ventas' }])) }))
vi.mock('@/composables/usePreguntasCuestionario', () => ({
  usePreguntasCuestionario: () => consulta(preguntas),
  useSeccionesCuestionario: () => consulta(secciones),
  useLlenado: () => consulta(llenado),
  useResponder: () => ({ mutate: responder }),
  useGuardarObservacion: () => ({ mutateAsync: guardarObservacion }),
}))
vi.mock('@/api/preguntasCuestionario', () => ({ descargarLlenado: (f: number, c?: number) => descargarLlenado(f, c) }))
vi.mock('@/lib/toast', () => ({ toastAdvertencia: vi.fn<() => void>() }))
vi.mock('@/lib/errores', () => ({ mostrarError: vi.fn<() => void>(), esConflictoDeEdicion: () => false }))

const Vista = (await import('@/views/fases/LlenadoCuestionarioView.vue')).default

const pregunta = (id: number, orden: number, extra: Partial<PreguntaCuestionario> = {}): PreguntaCuestionario => ({
  id,
  faseId: 5,
  cicloId: 3,
  cicloNombre: 'Ventas',
  seccionId: null,
  orden,
  texto: `¿Pregunta ${id}?`,
  bancoPreguntaId: null,
  sugeridoPorIa: false,
  sinRespaldoNormativo: false,
  justificacionAceptacion: null,
  fuente: null,
  estado: 'APROBADA',
  motivoRechazo: null,
  revisadoPor: 9,
  revisadoPorNombre: 'Bruno',
  revisadoEn: null,
  creadoPor: 1,
  creadoPorNombre: 'Ana',
  creadoEn: '2026-10-15T10:00:00Z',
  version: `v${id}`,
  ...extra,
})

let w: VueWrapper | null = null
const montar = () => {
  w = mount(Vista, { props: { id: '7', faseId: '5' }, attachTo: document.body })
  return w
}

beforeEach(() => {
  fase.value = { codigo: '3.1', estado: 'EN_PROCESO' }
  secciones.value = [{ id: 10, faseId: 5, cicloId: 3, nombre: 'Facturación', orden: 1, version: 'vs' }]
  preguntas.value = [
    pregunta(1, 1),
    pregunta(2, 2, { estado: 'PENDIENTE' }),
    pregunta(3, 3, { seccionId: 10 }),
  ]
  llenado.value = {
    respuestas: [{ preguntaId: 3, respuesta: 'NO', respondidoPor: 1, respondidoPorNombre: 'Ana', respondidoEn: '2026-10-15T15:00:00Z' }],
    observaciones: [{ cicloId: 3, seccionId: 10, texto: 'Nada raro', actualizadoPor: 1, actualizadoPorNombre: 'Ana', version: 'vo' }],
  }
  responder.mockReset()
  guardarObservacion.mockReset().mockResolvedValue({})
  descargarLlenado.mockReset().mockResolvedValue()
})
afterEach(() => {
  w?.unmount()
  w = null
})

describe('LlenadoCuestionarioView', () => {
  it('solo las aprobadas, agrupadas y numeradas sin las pendientes, con el avance', () => {
    const w = montar()
    expect(w.find('[data-testid="llenado-2"]').exists()).toBe(false)
    expect(w.find('[data-testid="llenado-sin-seccion"] [data-testid="llenado-1"] legend').text()).toContain('1')
    expect(w.find('[data-testid="llenado-seccion-10"] [data-testid="llenado-3"] legend').text()).toContain('Pregunta 2:')
    expect(w.find('[data-testid="avance-llenado"]').text()).toBe('1 de 2 respondidas')
    expect((w.find('#respuesta-3-NO').element as HTMLInputElement).checked).toBe(true)
    expect((w.find('#observaciones-10').element as HTMLTextAreaElement).value).toBe('Nada raro')
    expect(w.find('[data-testid="estado-observaciones-10"]').text()).toBe('Guardadas')
    // Vacías y sin tocar: no dice «Guardadas».
    expect(w.find('[data-testid="estado-observaciones-sin"]').text()).toBe('')
  })

  it('elegir una respuesta la manda; «Borrar respuesta» manda null', async () => {
    const w = montar()
    await w.find('#respuesta-1-SI').trigger('change')
    expect(responder).toHaveBeenCalledWith({ preguntaId: 1, respuesta: 'SI' }, expect.anything())
    await w.find('[aria-label="Borrar la respuesta de la pregunta 2"]').trigger('click')
    expect(responder).toHaveBeenCalledWith({ preguntaId: 3, respuesta: null }, expect.anything())
  })

  it('las observaciones se guardan al dejar el campo, con la versión que se leyó', async () => {
    const w = montar()
    const campo = w.find('#observaciones-10')
    await campo.setValue('Falta la firma del gerente')
    await campo.trigger('blur')
    await flushPromises()
    expect(guardarObservacion).toHaveBeenCalledWith({
      cicloId: 3,
      seccionId: 10,
      texto: 'Falta la firma del gerente',
      version: 'vo',
    })
  })

  it('descarga todo, o solo el ciclo que se ve', async () => {
    const w = montar()
    await w.find('[data-testid="descargar-todo"]').trigger('click')
    expect(descargarLlenado).toHaveBeenCalledWith(5, undefined)
    await w.find('[data-testid="descargar-ciclo"]').trigger('click')
    expect(descargarLlenado).toHaveBeenCalledWith(5, 3)
  })

  it('con la 3.1 revisada se lee y no se escribe', () => {
    fase.value = { codigo: '3.1', estado: 'REVISADO' }
    const w = montar()
    expect(w.text()).toContain('La 3.1 está revisada')
    expect(w.find('[data-testid="llenado-1"]').attributes('disabled')).toBeDefined()
    expect(w.find('[aria-label="Borrar la respuesta de la pregunta 2"]').exists()).toBe(false)
    expect(w.find('#observaciones-10').attributes('disabled')).toBeDefined()
  })

  it('sin preguntas aprobadas, lo dice', () => {
    preguntas.value = [pregunta(1, 1, { estado: 'PENDIENTE' })]
    expect(montar().text()).toContain('Todavía no hay preguntas aprobadas')
  })
})
