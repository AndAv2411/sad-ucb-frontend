import { beforeEach, describe, expect, it, vi } from 'vitest'
import { nextTick, ref } from 'vue'
import { flushPromises, mount } from '@vue/test-utils'
import type { Muestreo, MuestreoGuardar, ResultadoMuestreo } from '@/api/muestreo'

/**
 * El paso del sorteo (4.2, 2026-09-30): muestreo aleatorio simple con los parámetros de IDEA
 * (tamaño, semilla, rango y duplicados) y la ficha de la prueba. Lo que se fija: que no quedó
 * nada del muestreo por unidad monetaria, que el cuerpo lleva los parámetros, y que "Sortear"
 * guarda antes de sortear.
 */
const datos = ref<Muestreo | null>(null)
const guardar = vi.fn<(b: MuestreoGuardar) => Promise<Muestreo>>()
const ejecutar = vi.fn<() => Promise<ResultadoMuestreo>>()
const orden: string[] = []

vi.mock('@/composables/useMuestreo', () => ({
  useMuestreo: () => ({ data: datos, isPending: ref(false), isError: ref(false), refetch: vi.fn<() => void>() }),
  useGuardarMuestreo: () => ({ mutateAsync: guardar, isPending: ref(false) }),
  useEjecutarMuestreo: () => ({ mutateAsync: ejecutar, isPending: ref(false) }),
}))
vi.mock('@/lib/toast', () => ({ toastExito: vi.fn<() => void>() }))

const MuestreoConfiguracion = (await import('@/components/fase/MuestreoConfiguracion.vue')).default

function muestreo(campos: Partial<Muestreo> = {}): Muestreo {
  return {
    id: 7,
    faseId: 1,
    nombre: 'Cuentas por cobrar',
    poblacionNombre: 'cartera',
    totalRegistrosPoblacion: 462,
    totalMontoPoblacion: 9_378_340.91,
    partidasEspecificas: 3,
    finalidadPrueba: null,
    cuentaExaminada: null,
    objetivoPrueba: null,
    poblacionProbada: null,
    unidadMuestreo: null,
    procedimiento: null,
    definicionError: null,
    justificacion: null,
    tamanoMuestra: null,
    semilla: null,
    registroDesde: null,
    registroHasta: null,
    permitirDuplicados: false,
    registrosElegibles: 459,
    posicionesPartidas: [10, 200, 400],
    ejecutadoEn: null,
    elementosSorteados: 0,
    version: 'v1',
    ...campos,
  }
}

type Vm = {
  form: { tamanoMuestra: number | null; semilla: number | null; registroDesde: number | null; justificacion: string }
}

beforeEach(() => {
  datos.value = muestreo()
  orden.length = 0
  guardar.mockReset()
  guardar.mockImplementation(async (b) => {
    orden.push('guardar')
    return muestreo({ ...b, version: 'v2' })
  })
  ejecutar.mockReset()
  ejecutar.mockImplementation(async () => {
    orden.push('ejecutar')
    return {
      ejecutadoEn: '2026-09-30T10:00:00Z',
      semilla: 12345,
      tamanoMuestra: 25,
      registroDesde: 1,
      registroHasta: 462,
      permitirDuplicados: false,
      partidasEspecificas: 3,
      sorteados: 25,
      elementos: [],
      columnas: null,
      etiquetas: null,
    }
  })
})

describe('MuestreoConfiguracion · sorteo aleatorio simple', () => {
  it('no queda nada del muestreo por unidad monetaria', () => {
    const w = mount(MuestreoConfiguracion, { props: { muestreoId: 7 } })
    const texto = w.text()
    for (const viejo of ['factor de confiabilidad', 'intervalo', 'incorrección esperada', 'Riesgo de incorrección']) {
      expect(texto.toLowerCase()).not.toContain(viejo.toLowerCase())
    }
    expect(w.find('#tamanoMuestra').exists()).toBe(true)
    expect(w.find('#semilla').exists()).toBe(true)
    expect(w.find('#registroDesde').exists()).toBe(true)
    expect(w.find('#registroHasta').exists()).toBe(true)
    expect(w.find('#permitirDuplicados').exists()).toBe(true)
  })

  it('dice cuántos registros pueden salir, sin las partidas específicas', () => {
    const w = mount(MuestreoConfiguracion, { props: { muestreoId: 7 } })
    expect(w.find('[data-testid="pueden-salir"]').text()).toContain('Pueden salir 459 de 462 registros')
    expect(w.find('[data-testid="pueden-salir"]').text()).toContain('3 son partidas específicas')
  })

  /** 2026-10-08: con un rango sin guardar, solo restan las partidas que caen dentro (antes restaban las tres). */
  it('con un rango sin guardar, resta solo las partidas que caen dentro', async () => {
    const w = mount(MuestreoConfiguracion, { props: { muestreoId: 7 } })
    ;(w.vm as unknown as Vm).form.registroDesde = 300
    await nextTick()
    // Del 300 al 462 son 163; de las partidas (10, 200 y 400) solo la 400 está adentro.
    expect(w.find('[data-testid="pueden-salir"]').text()).toContain('Pueden salir 162')
  })

  /** Piloto, 2026-10-23: la ayuda dice qué es la semilla, no solo para qué sirve. */
  it('la ayuda de la semilla explica qué es', () => {
    const w = mount(MuestreoConfiguracion, { props: { muestreoId: 7 } })
    const ayuda = w.find('[data-testid="ayuda-semilla"]').text()
    expect(ayuda).toContain('Número que fija el sorteo')
    // Cómo se llena: a mano, con «Generar» o vacía (la genera el sistema al sortear).
    expect(ayuda).toContain('cualquier número entero')
    expect(ayuda).toContain('«Generar»')
    expect(ayuda).toContain('se genera al sortear')
  })

  it('"Generar" pone una semilla entera', async () => {
    const w = mount(MuestreoConfiguracion, { props: { muestreoId: 7 } })
    await w.find('[data-testid="generar-semilla"]').trigger('click')
    const semilla = (w.vm as unknown as Vm).form.semilla
    expect(Number.isInteger(semilla)).toBe(true)
    expect(semilla).toBeGreaterThan(0)
  })

  it('"Sortear" guarda los parámetros y después sortea, en ese orden', async () => {
    const w = mount(MuestreoConfiguracion, { props: { muestreoId: 7 } })
    const vm = w.vm as unknown as Vm
    vm.form.tamanoMuestra = 25
    vm.form.semilla = 12345
    vm.form.registroDesde = 10
    vm.form.justificacion = 'Tamaño acordado con el gerente del encargo'
    await w.find('[data-testid="sortear"]').trigger('click')
    await flushPromises()

    expect(orden).toEqual(['guardar', 'ejecutar'])
    expect(guardar.mock.calls[0]![0]).toMatchObject({
      nombre: 'Cuentas por cobrar',
      tamanoMuestra: 25,
      semilla: 12345,
      registroDesde: 10,
      registroHasta: null,
      permitirDuplicados: false,
      version: 'v1',
    })
    expect(w.emitted('ejecutado')).toHaveLength(1)
  })

  /** Sugerencia del tribunal (2026-12-10, V75): antes de sortear, por qué ese tamaño. Sin eso no se guarda ni se sortea. */
  it('"Sortear" exige la justificación del tamaño, y va junto al tamaño', async () => {
    const w = mount(MuestreoConfiguracion, { props: { muestreoId: 7 } })
    expect(w.find('[data-testid="parametros-sorteo"] [data-testid="campo-justificacion"]').exists()).toBe(true)
    const vm = w.vm as unknown as Vm
    vm.form.tamanoMuestra = 25
    await w.find('[data-testid="sortear"]').trigger('click')
    await flushPromises()
    expect(orden).toEqual([])
    expect(w.find('[data-testid="campo-justificacion"]').text()).toContain('por qué elegiste ese tamaño')

    vm.form.justificacion = 'Porque sí.'
    await w.find('[data-testid="sortear"]').trigger('click')
    await flushPromises()
    expect(orden).toEqual([])
    expect(w.find('[data-testid="campo-justificacion"]').text()).toContain('al menos 20 caracteres')

    vm.form.justificacion = 'Riesgo alto en la cuenta: se amplía la muestra.'
    await w.find('[data-testid="sortear"]').trigger('click')
    await flushPromises()
    expect(orden).toEqual(['guardar', 'ejecutar'])
  })

  it('guardar sin justificación sigue permitido', async () => {
    const w = mount(MuestreoConfiguracion, { props: { muestreoId: 7 } })
    ;(w.vm as unknown as Vm).form.tamanoMuestra = 25
    await w.find('form').trigger('submit')
    await flushPromises()
    expect(orden).toEqual(['guardar'])
  })

  it('siembra el formulario con lo guardado, semilla incluida', () => {
    datos.value = muestreo({ tamanoMuestra: 40, semilla: 777, permitirDuplicados: true })
    const w = mount(MuestreoConfiguracion, { props: { muestreoId: 7 } })
    expect((w.vm as unknown as Vm).form).toMatchObject({ tamanoMuestra: 40, semilla: 777 })
  })

  it('sin población avisa y no deja sortear', () => {
    datos.value = muestreo({ totalRegistrosPoblacion: null, registrosElegibles: 0 })
    const w = mount(MuestreoConfiguracion, { props: { muestreoId: 7 } })
    expect(w.text()).toContain('Primero carga la población')
    expect(w.find('[data-testid="sortear"]').attributes('disabled')).toBeDefined()
  })

  it('en solo lectura no hay botones', () => {
    const w = mount(MuestreoConfiguracion, { props: { muestreoId: 7, bloqueado: true } })
    expect(w.find('[data-testid="sortear"]').exists()).toBe(false)
    expect(w.find('[data-testid="generar-semilla"]').exists()).toBe(false)
  })
})
