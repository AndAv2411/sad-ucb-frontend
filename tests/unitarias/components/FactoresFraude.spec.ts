import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { ref } from 'vue'
import { flushPromises, mount, type VueWrapper } from '@vue/test-utils'
import type { EvaluacionFraude, FactorFraude } from '@/api/fraude'

/**
 * Los factores de riesgo de fraude de la 4.3 (V72): se cargan de lo guardado, se resumen, se guardan con la versión
 * leída, un factor presente pasa a la matriz como riesgo sin valorar y, bloqueado, se leen sin poder cambiarse.
 */
const factor = (codigo: string, grupo: FactorFraude['grupo'], extra: Partial<FactorFraude> = {}): FactorFraude => ({
  codigo,
  grupo,
  grupoNombre: { INCENTIVOS: 'Incentivos o presiones', OPORTUNIDADES: 'Oportunidades', ACTITUDES: 'Actitudes o racionalizaciones' }[grupo],
  texto: `Texto de ${codigo}.`,
  respuesta: null,
  observacion: null,
  ...extra,
})

const datos = ref<EvaluacionFraude>({ factores: [], conclusion: null, version: null })
const riesgos = ref<{ descripcion: string }[]>([])
const guardar = vi.fn<(v: unknown) => Promise<EvaluacionFraude>>()
const crearRiesgo = vi.fn<(v: unknown) => Promise<unknown>>()

vi.mock('@/composables/useFraude', () => ({
  useEvaluacionFraude: () => ({
    data: datos,
    isPending: ref(false),
    isError: ref(false),
    isFetching: ref(false),
    refetch: vi.fn<() => Promise<void>>(),
  }),
  useGuardarEvaluacionFraude: () => ({ mutateAsync: guardar, isPending: ref(false) }),
}))
vi.mock('@/composables/useRiesgos', () => ({
  useRiesgos: () => ({ data: riesgos }),
  useCrearRiesgo: () => ({ mutateAsync: crearRiesgo, isPending: ref(false) }),
}))
const esConflicto = vi.fn<(e: unknown) => boolean>()
vi.mock('@/lib/errores', () => ({ esConflictoDeEdicion: (e: unknown) => esConflicto(e), mostrarError: vi.fn<() => void>() }))
vi.mock('@/lib/toast', () => ({ toastExito: vi.fn<() => void>() }))

const FactoresFraude = (await import('@/components/fase/FactoresFraude.vue')).default

let w: VueWrapper | null = null
const montar = (props: Record<string, unknown> = {}) => {
  w = mount(FactoresFraude, { props: { faseId: 43, ...props } })
  return w
}
const botonDe = (codigo: string, texto: string) =>
  w!.find(`[data-testid="factor-${codigo}"]`).findAll('button').find((b) => b.text() === texto)!

beforeEach(() => {
  datos.value = {
    factores: [
      factor('I1', 'INCENTIVOS', { respuesta: 'SI', observacion: 'Préstamo con metas' }),
      factor('O1', 'OPORTUNIDADES'),
      factor('A1', 'ACTITUDES', { respuesta: 'NO' }),
    ],
    conclusion: 'Riesgo moderado',
    version: 'v1',
  }
  riesgos.value = []
  guardar.mockReset().mockResolvedValue({ ...datos.value, version: 'v2' })
  crearRiesgo.mockReset().mockResolvedValue({})
  esConflicto.mockReset().mockReturnValue(false)
})
afterEach(() => {
  w?.unmount()
  w = null
})

describe('FactoresFraude', () => {
  it('muestra los tres grupos de la NIA 240 y cuántos factores se respondieron y están presentes', () => {
    montar()
    expect(w!.find('[data-testid="grupo-INCENTIVOS"]').text()).toContain('Incentivos o presiones')
    expect(w!.find('[data-testid="grupo-ACTITUDES"]').exists()).toBe(true)
    expect(w!.find('[data-testid="resumen-fraude"]').text()).toMatch(/2 de 3 respondidos · 1\s+presente/)
    expect((w!.find('#observacion-factor-I1').element as HTMLTextAreaElement).value).toBe('Préstamo con metas')
  })

  it('la observación aparece recién al responder el factor', async () => {
    montar()
    expect(w!.find('#observacion-factor-O1').exists()).toBe(false)
    await botonDe('O1', 'Sí').trigger('click')
    expect(w!.find('#observacion-factor-O1').exists()).toBe(true)
  })

  it('guarda todas las respuestas, con la observación sin espacios de más y la versión leída', async () => {
    montar()
    await botonDe('O1', 'No aplica').trigger('click')
    await w!.find('#observacion-factor-A1').setValue('  Sin antecedentes  ')
    await w!.find('form').trigger('submit')
    await flushPromises()
    expect(guardar).toHaveBeenCalledWith({
      respuestas: [
        { codigo: 'I1', respuesta: 'SI', observacion: 'Préstamo con metas' },
        { codigo: 'O1', respuesta: 'NO_APLICA', observacion: null },
        { codigo: 'A1', respuesta: 'NO', observacion: 'Sin antecedentes' },
      ],
      conclusion: 'Riesgo moderado',
      version: 'v1',
    })
  })

  it('un factor presente se registra como riesgo sin valorar; si ya está en la matriz, lo dice', async () => {
    montar()
    expect(w!.find('[data-testid="registrar-O1"]').exists()).toBe(false)
    await w!.find('[data-testid="registrar-I1"]').trigger('click')
    await flushPromises()
    expect(crearRiesgo).toHaveBeenCalledWith(
      expect.objectContaining({
        descripcion: 'Riesgo de fraude (NIA 240): Texto de I1. Préstamo con metas',
        referenciaNia: 'NIA 240',
        impacto: null,
      }),
    )
    riesgos.value = [{ descripcion: 'Riesgo de fraude (NIA 240): Texto de I1. Préstamo con metas' }]
    await flushPromises()
    expect(w!.find('[data-testid="registrar-I1"]').exists()).toBe(false)
    expect(w!.find('[data-testid="factor-I1"]').text()).toContain('En la matriz')
  })

  it('bloqueado se lee sin guardar ni registrar', () => {
    montar({ bloqueado: true })
    expect(w!.find('button[type="submit"]').exists()).toBe(false)
    expect(w!.find('[data-testid="registrar-I1"]').exists()).toBe(false)
    expect(w!.find('#fraudeConclusion').attributes('disabled')).toBeDefined()
  })
})
