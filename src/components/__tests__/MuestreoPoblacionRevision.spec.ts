import { beforeEach, describe, expect, it, vi } from 'vitest'
import { ref } from 'vue'
import { mount } from '@vue/test-utils'

/**
 * La revisión de la población (2026-09-24): qué conviene mirar antes de sortear.
 *
 * Lo que más vigilan estas pruebas es que el panel **señale y no marque**. Confirmar una partida específica
 * sigue siendo una acción deliberada del auditor, con su botón de guardar.
 */
const guardarPartidas = vi.fn<(ids: number[]) => Promise<unknown>>().mockResolvedValue(undefined)

const CANDIDATOS = [
  {
    poblacionElementoId: 10,
    numeroFila: 4,
    codigo: 'C004',
    cliente: 'Cliente Grande',
    saldo: 72796.91,
    yaSeleccionado: false,
    motivos: ['Su saldo supera el intervalo de muestreo: entraría a la muestra igual'],
  },
  {
    poblacionElementoId: 11,
    numeroFila: 5,
    codigo: 'C005',
    cliente: 'Cliente Negativo',
    saldo: -12.27,
    yaSeleccionado: false,
    motivos: ['Saldo negativo'],
  },
]

const revision = ref<{
  intervalo: number | null
  materialidadEjecucion: number | null
  revisados: number
  candidatos: typeof CANDIDATOS
} | null>(null)

const elementos = ref<{ id: number; numeroFila: number; codigo: string; cliente: string; saldo: number; seleccionado: boolean }[]>(
  [],
)

const consulta = <T,>(data: T) => ({
  data: ref(data),
  isPending: ref(false),
  isError: ref(false),
  isFetching: ref(false),
  error: ref(null),
  refetch: vi.fn<() => void>(),
})

vi.mock('@/composables/useMuestreo', () => {
  const mutacion = (fn: unknown) => ({ mutateAsync: fn, isPending: ref(false) })
  return {
    usePoblacion: () => ({
      data: ref({
        elementos: elementos.value,
        pagina: 0,
        totalPaginas: 1,
        totalElementos: elementos.value.length,
        poblacionNombre: 'Cartera',
        totalRegistrosPoblacion: elementos.value.length,
        totalMontoPoblacion: 1000,
      }),
      isPending: ref(false),
      isError: ref(false),
      isFetching: ref(false),
      error: ref(null),
      refetch: vi.fn<() => void>(),
    }),
    useRevisionPoblacion: () => consulta(revision.value),
    useGuardarPartidasEspecificas: () => mutacion(guardarPartidas),
    useVistaPreviaPoblacion: () => mutacion(vi.fn<() => Promise<unknown>>()),
    useImportarPoblacion: () => mutacion(vi.fn<() => Promise<unknown>>()),
  }
})

const MuestreoPoblacion = (await import('@/components/fase/MuestreoPoblacion.vue')).default

const montar = (bloqueado = false) => mount(MuestreoPoblacion, { props: { faseId: 1, bloqueado } })

beforeEach(() => {
  guardarPartidas.mockClear()
  elementos.value = [
    { id: 10, numeroFila: 4, codigo: 'C004', cliente: 'Cliente Grande', saldo: 72796.91, seleccionado: false },
    { id: 11, numeroFila: 5, codigo: 'C005', cliente: 'Cliente Negativo', saldo: -12.27, seleccionado: false },
    { id: 12, numeroFila: 6, codigo: 'C006', cliente: 'Cliente Normal', saldo: 120.97, seleccionado: false },
  ]
  revision.value = {
    intervalo: 50000,
    materialidadEjecucion: 50000,
    revisados: 3,
    candidatos: CANDIDATOS,
  }
})

describe('MuestreoPoblacion · revisión aritmética', () => {
  it('lista lo que conviene revisar, con su motivo', () => {
    const t = montar().find('[data-testid="revision"]').text()

    expect(t).toContain('Cliente Grande')
    expect(t).toContain('supera el intervalo de muestreo')
    expect(t).toContain('Cliente Negativo')
    expect(t).toContain('Saldo negativo')
  })

  it('dice cuántos son sobre cuántos se miraron', () => {
    expect(montar().find('[data-testid="revision"]').text()).toMatch(/2\s*de\s*3/)
  })

  /**
   * El número de registro va primero en cada hallazgo (2026-09-24): es con lo que se busca la fila en la
   * tabla de arriba. Sin él, "72.796,91 Cliente Grande" obliga a rastrear a mano entre 462 filas.
   */
  it('cada hallazgo trae su número de registro', () => {
    const t = montar().find('[data-testid="candidato-10"]').text()

    expect(t).toMatch(/N\.º\s*4/)
    expect(t).toContain('Cliente Grande')
  })

  /** Primero el dato, después lo observado sobre él: la tabla va arriba y los hallazgos abajo. */
  it('la tabla de la población va antes que los hallazgos', () => {
    const w = montar()
    const html = w.html()

    expect(html.indexOf('p-datatable')).toBeGreaterThan(-1)
    expect(html.indexOf('p-datatable')).toBeLessThan(html.indexOf('data-testid="revision"'))
  })

  /** Y la rúbrica va entre las dos: explica de dónde sale cada umbral antes de mostrar los hallazgos. */
  it('la rúbrica va antes de los hallazgos y arranca plegada', () => {
    const w = montar()
    const rubrica = w.find('[data-testid="rubrica-revision"]')

    expect(rubrica.exists()).toBe(true)
    expect(rubrica.attributes('open')).toBeUndefined()
    const html = w.html()
    expect(html.indexOf('data-testid="rubrica-revision"')).toBeLessThan(
      html.indexOf('data-testid="revision"'),
    )
  })

  it('la rúbrica dice de dónde sale cada umbral, con su valor', () => {
    const t = montar().find('[data-testid="tabla-reglas"]').text()

    expect(t).toContain('materialidad de ejecución ÷ factor de confiabilidad')
    expect(t).toMatch(/50[.,]000[.,]00/)
    expect(t).toContain('El saldo es negativo')
    expect(t).toContain('no usa umbral')
  })

  /** Sin configuración, la rúbrica lo dice en vez de mostrar un umbral vacío. */
  it('sin configuración la rúbrica avisa que falta completarla', () => {
    revision.value = { ...revision.value!, intervalo: null, materialidadEjecucion: null }

    expect(montar().find('[data-testid="tabla-reglas"]').text()).toContain('falta completar')
  })

  /** La rúbrica se consulta aunque no haya nada señalado: dice qué se revisó. */
  it('la rúbrica se muestra aunque no haya hallazgos', () => {
    revision.value = { ...revision.value!, candidatos: [] }
    const w = montar()

    expect(w.find('[data-testid="rubrica-revision"]').exists()).toBe(true)
    expect(w.find('[data-testid="revision"]').exists()).toBe(false)
  })

  /**
   * Nada de IA en esta pantalla (2026-09-24): el punto 2 se mudó a 5.1, así que el botón "Candidatos IA"
   * que estaba acá deshabilitado prometía algo que no va a llegar, y sin ese botón al lado aclarar "no es
   * IA" era ruido defensivo. Este test evita que vuelva cualquiera de las dos cosas.
   */
  it('no menciona la IA ni ofrece un botón suyo', () => {
    const w = montar()

    expect(w.text()).not.toMatch(/(?:^|[^A-Za-zÁÉÍÓÚÑáéíóúñ])IA(?:[^A-Za-zÁÉÍÓÚÑáéíóúñ]|$)/)
    const botones = w.findAll('button').map((b) => b.text())
    expect(botones.filter((t) => /IA|sugerencia/i.test(t))).toEqual([])
  })

  /**
   * El corazón de esto: el panel **señala**. Pulsar "Marcar todos" agrega a la selección, pero guardar
   * sigue siendo otra acción — si esto se rompiera, el sistema estaría decidiendo por el auditor.
   */
  it('marcar todos no guarda nada por su cuenta', async () => {
    const w = montar()
    await w.find('[data-testid="marcar-candidatos"]').trigger('click')

    expect(guardarPartidas).not.toHaveBeenCalled()
  })

  it('al marcar todos, los candidatos salen de la lista', async () => {
    const w = montar()
    expect(w.find('[data-testid="candidato-10"]').exists()).toBe(true)

    await w.find('[data-testid="marcar-candidatos"]').trigger('click')

    expect(w.find('[data-testid="revision"]').exists()).toBe(false)
  })

  /** Lo ya confirmado no se repite: el panel muestra lo que falta mirar. */
  it('no muestra los que ya están marcados como partida específica', () => {
    elementos.value = elementos.value.map((e) => (e.id === 10 ? { ...e, seleccionado: true } : e))

    const w = montar()
    expect(w.find('[data-testid="candidato-10"]').exists()).toBe(false)
    expect(w.find('[data-testid="candidato-11"]').exists()).toBe(true)
  })

  it('sin candidatos no muestra el panel', () => {
    revision.value = { ...revision.value!, candidatos: [] }

    expect(montar().find('[data-testid="revision"]').exists()).toBe(false)
  })

  /** Quien revisa una sub-fase ajena ve lo señalado, pero no puede marcarlo. */
  it('en solo lectura se ve la lista pero no el botón', () => {
    const w = montar(true)

    expect(w.find('[data-testid="revision"]').exists()).toBe(true)
    expect(w.find('[data-testid="marcar-candidatos"]').exists()).toBe(false)
  })
})
