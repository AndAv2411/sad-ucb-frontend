import { beforeEach, describe, expect, it, vi } from 'vitest'
import { ref } from 'vue'
import { flushPromises, mount } from '@vue/test-utils'

/**
 * El cuestionario de muestreo de 4.2 según la NIA 530 (2026-09-22/23): cuatro decisiones del auditor y el
 * sistema calcula el resto. **El factor de confianza ya no se teclea**: antes había que saber que "3" era un
 * 95 % de confianza, y el usuario pidió que eso dejara de ser así.
 *
 * Lo que vigilan estas pruebas es lo que no se ve a simple vista: que la pantalla no vuelva a pedir campos que
 * el backend ya no tiene (mandaba texto que nadie leía), que el cálculo se muestre en porcentaje y que la
 * materialidad sugerida desde 4.1 se registre como un cambio sin guardar de verdad.
 */
const guardarConfig = vi.fn<(body: unknown) => Promise<{ version: string }>>()
const ejecutar = vi.fn<() => Promise<unknown[]>>()

const CALCULO_BASE = {
  riesgoAceptacionIncorrecta: 0.05,
  factorConfiabilidad: 3,
  factorExpansion: null,
  incorreccionEsperadaAjustada: null,
  intervalo: 166.67,
  tamanoMuestra: 5400,
}

function datos(extra: Record<string, unknown> = {}) {
  return {
    materialidadEjecucion: 500,
    incorreccionEsperada: null,
    riesgoIncorreccionMaterial: null,
    otrosProcedimientosSustantivos: false,
    finalidadPrueba: null,
    cuentaExaminada: null,
    objetivoPrueba: null,
    poblacionProbada: null,
    unidadMuestreo: null,
    procedimiento: null,
    definicionError: null,
    justificacion: null,
    version: 'v1',
    poblacionNombre: 'Cuentas por cobrar',
    totalRegistrosPoblacion: 40,
    totalMontoPoblacion: 900000,
    valorPartidasEspecificas: 100000,
    valorPoblacionSujetaAMuestreo: 800000,
    calculo: null,
    ejecucion: null,
    ...extra,
  }
}

let datosActuales = datos()

beforeEach(() => {
  materialidad41.value = null
  guardarConfig.mockReset()
  ejecutar.mockReset()
})

vi.mock('@/composables/useMuestreo', () => ({
  useConfiguracionMuestreo: () => ({
    data: ref(datosActuales),
    isPending: ref(false),
    isError: ref(false),
    isFetching: ref(false),
    refetch: vi.fn<() => void>(),
  }),
  useGuardarConfiguracionMuestreo: () => ({ mutateAsync: guardarConfig, isPending: ref(false) }),
  useEjecutarMuestreo: () => ({ mutateAsync: ejecutar, isPending: ref(false) }),
}))

/**
 * La materialidad de 4.1, de donde 4.2 saca la sugerencia. Es una `ref` que cada test fija: la real la
 * traen dos consultas (índice de fases y materialidad de 4.1), que acá no vienen al caso.
 *
 * Desde el 2026-09-23 es el **objeto entero** y no un monto: la sugerencia es específica de la cuenta →
 * de desempeño → global, así que hacen falta los tres escalones y la lista de cuentas.
 */
type M41 = {
  valorCalculado: number | null
  valorRedondeado: number | null
  valorDesempenoCalculado: number | null
  valorDesempenoRedondeado: number | null
  materialidadesEspecificas: { cuenta: string; saldo: number; materialidad: number | null; orden: number }[]
}
const materialidad41 = ref<M41 | null>(null)

/** Una 4.1 con solo la global calculada, que es el caso más simple. */
const soloGlobal = (valorCalculado: number): M41 => ({
  valorCalculado,
  valorRedondeado: null,
  valorDesempenoCalculado: null,
  valorDesempenoRedondeado: null,
  materialidadesEspecificas: [],
})

vi.mock('@/composables/useMaterialidad', () => ({
  useMaterialidad41: () => materialidad41,
}))

// Sin proyectoId no se monta: evita que la sugerencia de riesgo de la 4.3 pida datos que no vienen al caso.
const MuestreoConfiguracion = (await import('@/components/fase/MuestreoConfiguracion.vue')).default

function montar() {
  return mount(MuestreoConfiguracion, { props: { faseId: 1 } })
}

type Vm = {
  form: {
    cuentaExaminada: string
    materialidadEjecucion: number | null
    incorreccionEsperada: number | null
    riesgoIncorreccionMaterial: 'ALTO' | 'MODERADO' | 'BAJO' | null
    otrosProcedimientosSustantivos: boolean
    justificacion: string
  }
}

describe('MuestreoConfiguracion · el cuestionario', () => {
  /**
   * Los campos que se fueron con la NIA 530: el factor de confianza, las desviaciones, las dos reducciones de
   * riesgo y el valor monetario tecleado. Si alguno volviera, la pantalla pediría un dato que el servidor
   * ignora, y quien lo escribe creería que cuenta.
   */
  it('ya no pide el factor de confianza ni los campos que se fueron', () => {
    const w = montar()

    const reaparecidos = [
      '#factorConfianza',
      '#desviaciones',
      '#reduccionControles',
      '#reduccionOtros',
      '#valorMonetario',
    ].filter((id) => w.find(id).exists())
    // Se compara la lista de los que reaparecieron: así el fallo dice cuál fue.
    expect(reaparecidos).toEqual([])
    // Lo que no puede volver es que la pantalla **pida** teclear el factor. Los números de la tabla de
    // factores (2,31, 4,61) sí aparecen desde el 2026-09-23, en la rúbrica que explica de dónde salen: el
    // test no puede prohibirlos sueltos sin prohibir también la explicación.
    expect(w.text()).not.toMatch(/no el porcentaje|anotar el porcentaje detrás/i)
    expect(w.text()).not.toMatch(/Desviaciones esperadas|Reducción del riesgo por/i)
  })

  it('pide las cuatro decisiones y la justificación', () => {
    const w = montar()

    const faltan = [
      '#materialidadEjecucion',
      '#incorreccionEsperada',
      '#riesgoIncorreccion',
      '#otrosProcedimientos',
      '#justificacion',
    ].filter((id) => !w.find(id).exists())
    expect(faltan).toEqual([])
  })

  /** Lo que hace el navegador al pulsar la tecla: si alguien cancela el `keydown`, no se escribe. */
  function pulsar(input: HTMLElement, tecla: string): boolean {
    const evento = new KeyboardEvent('keydown', { key: tecla, bubbles: true, cancelable: true })
    input.dispatchEvent(evento)
    return evento.defaultPrevented
  }

  it.each(['materialidadEjecucion', 'incorreccionEsperada'])('%s no deja escribir el signo menos', (campo) => {
    const w = mount(MuestreoConfiguracion, { props: { faseId: 1 }, attachTo: document.body })

    expect(pulsar(w.find(`#${campo}`).element as HTMLElement, '-')).toBe(true)
    expect(pulsar(w.find(`#${campo}`).element as HTMLElement, '5')).toBe(false)
    w.unmount()
  })

  it('guarda solo lo que el backend conoce', async () => {
    datosActuales = datos({ version: 'v7' })
    guardarConfig.mockResolvedValue({ version: 'v8' })
    const w = montar()
    const vm = w.vm as unknown as Vm
    vm.form.incorreccionEsperada = 2000
    vm.form.riesgoIncorreccionMaterial = 'MODERADO'
    vm.form.otrosProcedimientosSustantivos = true
    vm.form.justificacion = '  Cartera concentrada  '
    await w.find('form').trigger('submit')

    expect(guardarConfig).toHaveBeenCalledWith({
      materialidadEjecucion: 500,
      incorreccionEsperada: 2000,
      riesgoIncorreccionMaterial: 'MODERADO',
      otrosProcedimientosSustantivos: true,
      // La ficha de la prueba viaja vacía cuando no se llenó: `null`, no cadena vacía.
      finalidadPrueba: null,
      cuentaExaminada: null,
      objetivoPrueba: null,
      poblacionProbada: null,
      unidadMuestreo: null,
      procedimiento: null,
      definicionError: null,
      justificacion: 'Cartera concentrada',
      version: 'v7',
    })
  })

  it('siembra el formulario con lo que devuelve el servidor', () => {
    datosActuales = datos({
      incorreccionEsperada: 1500,
      riesgoIncorreccionMaterial: 'BAJO',
      otrosProcedimientosSustantivos: true,
      justificacion: 'Sin hallazgos previos',
    })
    const vm = montar().vm as unknown as Vm

    expect(vm.form.incorreccionEsperada).toBe(1500)
    expect(vm.form.riesgoIncorreccionMaterial).toBe('BAJO')
    expect(vm.form.otrosProcedimientosSustantivos).toBe(true)
    expect(vm.form.justificacion).toBe('Sin hallazgos previos')
  })

  it('una materialidad en cero no se guarda', async () => {
    datosActuales = datos({ materialidadEjecucion: null })
    const w = montar()
    ;(w.vm as unknown as Vm).form.materialidadEjecucion = 0
    await w.find('form').trigger('submit')

    expect(guardarConfig).not.toHaveBeenCalled()
    expect(w.text()).toContain('mayor que cero')
  })
})

describe('MuestreoConfiguracion · la población', () => {
  it('muestra el total, las partidas específicas y lo que se sortea', () => {
    datosActuales = datos()
    const texto = montar().find('[data-testid="resumen-poblacion"]').text()

    expect(texto).toContain('Cuentas por cobrar')
    expect(texto).toMatch(/900[.,]000[.,]00/)
    expect(texto).toMatch(/100[.,]000[.,]00/)
    expect(texto).toMatch(/800[.,]000[.,]00/)
  })

  it('sin población avisa y no muestra el resumen', () => {
    datosActuales = datos({ totalRegistrosPoblacion: 0 })
    const w = montar()

    expect(w.text()).toContain('Primero hay que cargar la población')
    expect(w.find('[data-testid="resumen-poblacion"]').exists()).toBe(false)
  })
})

/**
 * "Que el usuario introduzca el valor en porcentaje como en 4.1": el factor ya no se escribe, pero lo que el
 * sistema calculó se explica en porcentaje —5 %, confianza 95 %— y no como un "3" suelto.
 */
describe('MuestreoConfiguracion · cómo se calcula la muestra', () => {
  it('muestra el riesgo y la confianza en porcentaje, y el factor ya calculado', () => {
    datosActuales = datos({ calculo: CALCULO_BASE })
    const w = montar()

    expect(w.find('[data-testid="paso-riesgo"]').text()).toContain('Riesgo de aceptación incorrecta: 5 %')
    expect(w.find('[data-testid="paso-riesgo"]').text()).toContain('confianza del 95 %')
    expect(w.find('[data-testid="paso-factor"]').text()).toContain('Factor de confiabilidad: 3,00')
    expect(w.find('[data-testid="paso-factor"]').text()).toContain('lo calcula el sistema')
  })

  /** Con riesgo moderado y sin otros procedimientos el riesgo es 8,33 %: la confianza deja de ser el "95" de memoria. */
  it('la confianza sale del riesgo, no de una constante: 8,33 % de riesgo son 91,67 % de confianza', () => {
    datosActuales = datos({
      calculo: { ...CALCULO_BASE, riesgoAceptacionIncorrecta: 0.0833, factorConfiabilidad: 2.49 },
    })
    const texto = montar().find('[data-testid="paso-riesgo"]').text()

    expect(texto).toContain('8,33 %')
    expect(texto).toContain('confianza del 91,67 %')
  })

  it('muestra el intervalo y el tamaño, y explica de dónde salen', () => {
    datosActuales = datos({ calculo: CALCULO_BASE })
    const w = montar()

    expect(w.find('[data-testid="paso-intervalo"]').text()).toMatch(/166[.,]67/)
    expect(w.find('[data-testid="paso-intervalo"]').text()).toContain('÷ factor de confiabilidad')
    expect(w.find('[data-testid="paso-tamano"]').text()).toContain('Tamaño de la muestra: 5400')
    expect(w.find('[data-testid="paso-tamano"]').text()).toContain('redondeado hacia arriba')
  })

  /** El backend manda el factor de expansión en `null` cuando no se espera ningún error: no hay nada que ampliar. */
  it('no muestra el paso de la expansión si no se espera ninguna incorrección', () => {
    datosActuales = datos({ calculo: CALCULO_BASE })

    expect(montar().find('[data-testid="paso-expansion"]').exists()).toBe(false)
  })

  it('con una incorrección esperada, muestra la ampliada y la resta en el intervalo', () => {
    datosActuales = datos({
      incorreccionEsperada: 100,
      calculo: {
        ...CALCULO_BASE,
        factorExpansion: 1.6,
        incorreccionEsperadaAjustada: 160,
        intervalo: 113.33,
      },
    })
    const w = montar()

    expect(w.find('[data-testid="paso-expansion"]').text()).toMatch(/160[.,]00/)
    expect(w.find('[data-testid="paso-expansion"]').text()).toContain('1,60')
    expect(w.find('[data-testid="paso-intervalo"]').text()).toContain('− incorrección esperada ajustada')
  })

  it('mientras falte materialidad o riesgo, dice qué hace falta en vez de mostrar un cálculo vacío', () => {
    datosActuales = datos({ calculo: null })
    const w = montar()

    expect(w.find('[data-testid="calculo"]').exists()).toBe(false)
    expect(w.find('[data-testid="calculo-pendiente"]').text()).toMatch(/materialidad de ejecución y el riesgo/)
  })

  /** El cálculo es el del último guardado: si el formulario cambió después, hay que avisarlo. */
  it('avisa que el cálculo está desactualizado si se cambia el cuestionario sin guardar', async () => {
    datosActuales = datos({ calculo: CALCULO_BASE })
    const w = montar()
    expect(w.text()).not.toContain('guarda para actualizar este cálculo')

    ;(w.vm as unknown as Vm).form.riesgoIncorreccionMaterial = 'ALTO'
    await w.vm.$nextTick()

    expect(w.text()).toContain('guarda para actualizar este cálculo')
  })
})

describe('MuestreoConfiguracion · ejecutar', () => {
  const botonEjecutar = (w: ReturnType<typeof montar>) =>
    w.findAll('button').find((b) => /ejecutar/i.test(b.text()))!

  /** Antes el 400 del servidor era lo único que decía que faltaba: ahora se avisa en el campo. */
  it('sin riesgo de incorrección material avisa en el campo y no ejecuta', async () => {
    datosActuales = datos()
    const w = montar()
    await botonEjecutar(w).trigger('click')
    await flushPromises()

    expect(w.text()).toContain('Elige el riesgo de incorrección material')
    expect(guardarConfig).not.toHaveBeenCalled()
    expect(ejecutar).not.toHaveBeenCalled()
  })

  it('sin materialidad avisa en el campo y no ejecuta', async () => {
    datosActuales = datos({ materialidadEjecucion: null, riesgoIncorreccionMaterial: 'ALTO' })
    const w = montar()
    await botonEjecutar(w).trigger('click')
    await flushPromises()

    expect(w.text()).toContain('Indica la materialidad de ejecución')
    expect(ejecutar).not.toHaveBeenCalled()
  })

  it('con el cuestionario completo guarda y ejecuta, en ese orden', async () => {
    datosActuales = datos({ riesgoIncorreccionMaterial: 'MODERADO' })
    guardarConfig.mockResolvedValue({ version: 'v2' })
    ejecutar.mockResolvedValue([{}, {}, {}])
    const w = montar()
    await botonEjecutar(w).trigger('click')
    await flushPromises()

    expect(guardarConfig).toHaveBeenCalledOnce()
    expect(ejecutar).toHaveBeenCalledOnce()
    expect(guardarConfig.mock.invocationCallOrder[0]).toBeLessThan(ejecutar.mock.invocationCallOrder[0]!)
    expect(w.emitted('ejecutado')).toHaveLength(1)
  })

  it('muestra la muestra ya ejecutada: elementos y arranque aleatorio', () => {
    datosActuales = datos({
      riesgoIncorreccionMaterial: 'MODERADO',
      calculo: CALCULO_BASE,
      ejecucion: { arranqueAleatorio: 123.45, elementosSeleccionados: 87 },
    })
    const w = montar()

    expect(w.find('[data-testid="ejecucion"]').text()).toMatch(/Elementos seleccionados:\s*87/)
    expect(w.find('[data-testid="ejecucion"]').text()).toMatch(/123[.,]45/)
    expect(botonEjecutar(w).text()).toContain('Volver a ejecutar')
  })

  it('sin ejecutar no muestra el bloque de la muestra', () => {
    datosActuales = datos()

    expect(montar().find('[data-testid="ejecucion"]').exists()).toBe(false)
  })
})

/**
 * La materialidad de ejecución sale de la global calculada de 4.1 (2026-09-22). Los papeles de la
 * cátedra usan esa, y el campo decía "Viene de la sub-fase 4.1" sin que fuera cierto.
 */
describe('MuestreoConfiguracion · materialidad de ejecución sugerida desde 4.1', () => {
  const valor = (w: ReturnType<typeof montar>) =>
    (w.find('#materialidadEjecucion').element as HTMLInputElement).value

  it('sugiere la global calculada cuando todavía no hay una guardada', () => {
    datosActuales = datos({ materialidadEjecucion: null })
    materialidad41.value = soloGlobal(487500)
    const w = montar()

    expect(valor(w)).toContain('487')
    expect(w.text()).toMatch(/sugerida: la materialidad global de 4\.1/i)
  })

  /** "Sigue editable": es una sugerencia, no un enlace. */
  it('deja el campo editable', () => {
    datosActuales = datos({ materialidadEjecucion: null })
    materialidad41.value = soloGlobal(487500)
    const w = montar()

    expect(w.find('#materialidadEjecucion').attributes('disabled')).toBeUndefined()
  })

  /** Lo que el auditor ya confirmó no se pisa, aunque 4.1 haya cambiado después. */
  it('no pisa una materialidad ya guardada', () => {
    datosActuales = datos({ materialidadEjecucion: 15000 })
    materialidad41.value = soloGlobal(487500)
    const w = montar()

    expect(valor(w)).toContain('15')
    expect(valor(w)).not.toContain('487')
    expect(w.text()).not.toMatch(/sugerida: la materialidad global/i)
  })

  /** 4.1 llega por su cuenta y después: hay que esperar a las dos cosas, en cualquier orden. */
  it('la sugiere aunque 4.1 llegue después de la configuración', async () => {
    datosActuales = datos({ materialidadEjecucion: null })
    const w = montar()
    expect(valor(w)).toBe('')

    materialidad41.value = soloGlobal(487500)
    await w.vm.$nextTick()

    expect(valor(w)).toContain('487')
  })

  it('no sugiere nada si 4.1 todavía no calculó', () => {
    datosActuales = datos({ materialidadEjecucion: null })
    const w = montar()

    expect(valor(w)).toBe('')
    expect(w.text()).not.toMatch(/sugerida: la materialidad global/i)
  })

  /** Quien revisa una sub-fase ajena o aprobada tiene que ver lo guardado, no una sugerencia sin confirmar. */
  it('no sugiere nada en solo lectura', () => {
    datosActuales = datos({ materialidadEjecucion: null })
    materialidad41.value = soloGlobal(487500)
    const w = mount(MuestreoConfiguracion, { props: { faseId: 1, bloqueado: true } })

    expect(valor(w)).toBe('')
  })

  /** Cuenta como cambio sin guardar de verdad y viaja al backend. */
  it('la sugerencia se guarda con el resto del formulario', async () => {
    datosActuales = datos({ materialidadEjecucion: null })
    materialidad41.value = soloGlobal(487500)
    guardarConfig.mockResolvedValue({ version: 'v2' })
    const w = montar()

    await w.find('form').trigger('submit')

    expect(guardarConfig).toHaveBeenCalledWith(expect.objectContaining({ materialidadEjecucion: 487500 }))
  })

  /** Si el auditor la borra a propósito, no vuelve a aparecer sola cuando cambia 4.1. */
  it('no reaparece si el auditor la borra', async () => {
    datosActuales = datos({ materialidadEjecucion: null })
    materialidad41.value = soloGlobal(487500)
    const w = montar()
    expect(valor(w)).toContain('487')

    const input = w.find('#materialidadEjecucion')
    ;(input.element as HTMLInputElement).value = ''
    await input.trigger('input')
    await input.trigger('blur')
    materialidad41.value = soloGlobal(500000)
    await w.vm.$nextTick()

    expect(valor(w)).toBe('')
  })
})

/**
 * La rúbrica del factor: **las dos tablas del papel de la cátedra, tal como están ahí**.
 *
 * Hubo una versión anterior con una tabla de seis combinaciones derivada de nuestro modelo, más prosa
 * explicando la fórmula. Se quitó a pedido del usuario: la había armado yo, no estaba en su material, y el
 * panel quedaba confuso. Estos tests fijan que quede corto y fiel.
 */
describe('MuestreoConfiguracion · rúbrica del factor', () => {
  const factores = (w: ReturnType<typeof montar>) => w.find('[data-testid="tabla-factor"]').text()

  it('muestra la tabla de factores del papel, de 50 % a 99 %', () => {
    datosActuales = datos()
    const t = factores(montar())

    expect(t).toContain('50 %')
    expect(t).toContain('0,70')
    // El valor que originó la pregunta del usuario.
    expect(t).toContain('95 %')
    expect(t).toContain('3,00')
    expect(t).toContain('99 %')
    expect(t).toContain('4,60')
  })

  /** El papel dice 3,7 en el 98 % y la fórmula da 3,91: esa fila queda fuera. */
  it('no muestra la fila del 98 %, que en el papel no cuadra', () => {
    datosActuales = datos()

    expect(factores(montar())).not.toContain('98 %')
  })

  it('muestra la segunda tabla del papel, con sus tramos', () => {
    datosActuales = datos()
    const t = montar().find('[data-testid="tabla-catedra"]').text()

    expect(t).toContain('Reducción del riesgo requerida')
    expect(t).toContain('80 – 90 %')
    expect(t).toContain('1,6 – 2,3')
    expect(t).toContain('65 – 75 %')
  })

  /**
   * Lo que se quitó no puede volver: la tabla de seis combinaciones, la fórmula escrita en prosa y el
   * párrafo que comparaba nuestro modelo con la banda. El panel tiene que quedar corto.
   */
  it('no vuelve a traer el panel largo', () => {
    datosActuales = datos()
    // Solo el panel: "Otros procedimientos" es además la etiqueta legítima del checkbox del cuestionario,
    // así que mirar la pantalla entera haría fallar este test por algo que sí tiene que estar.
    const t = montar().find('details').text()

    expect(t).not.toContain('−ln(riesgo)')
    expect(t).not.toContain('Otros procedimientos')
    expect(t).not.toMatch(/Coinciden en riesgo alto|por encima de la banda/)
  })

  it('dice en una línea que el factor no se escribe', () => {
    datosActuales = datos()

    expect(montar().text()).toContain('no hace falta escribirlo')
  })
})

/**
 * La ficha de la prueba (2026-09-23). Las siete respuestas del papel de trabajo de la cátedra que dicen
 * **qué prueba es**. No entran en ningún cálculo: son lo que un revisor necesita para saber qué se probó.
 * Antes caían todas en "Justificación", que había quedado de cajón de sastre.
 */
describe('MuestreoConfiguracion · la ficha de la prueba', () => {
  const CAMPOS = [
    'finalidadPrueba',
    'cuentaExaminada',
    'objetivoPrueba',
    'poblacionProbada',
    'unidadMuestreo',
    'procedimiento',
    'definicionError',
  ] as const

  it('están los siete campos, cada uno con su rótulo', () => {
    datosActuales = datos()
    const w = montar()

    const faltan = CAMPOS.filter((id) => !w.find(`#${id}`).exists())
    expect(faltan).toEqual([])
    expect(w.text()).toContain('Objetivo de la prueba (la afirmación)')
    expect(w.text()).toContain('Unidad de muestreo')
    expect(w.text()).toContain('Definición de error')
  })

  /** La justificación sigue existiendo y es otra cosa: el juicio profesional, no la descripción. */
  it('la justificación sigue siendo un campo aparte', () => {
    datosActuales = datos()

    expect(montar().find('#justificacion').exists()).toBe(true)
  })

  it('siembra la ficha con lo que devuelve el servidor', () => {
    datosActuales = datos({
      cuentaExaminada: 'Activos fijos e intangibles',
      objetivoPrueba: 'Los bienes raíces son propiedad de la entidad',
      definicionError: 'Diferencia de lo recontado con lo registrado',
    })
    const w = montar()

    expect((w.find('#cuentaExaminada').element as HTMLTextAreaElement).value).toBe(
      'Activos fijos e intangibles',
    )
    expect((w.find('#objetivoPrueba').element as HTMLTextAreaElement).value).toBe(
      'Los bienes raíces son propiedad de la entidad',
    )
    expect((w.find('#definicionError').element as HTMLTextAreaElement).value).toBe(
      'Diferencia de lo recontado con lo registrado',
    )
  })

  it('guarda los siete, sin espacios de sobra', async () => {
    datosActuales = datos()
    guardarConfig.mockResolvedValue({ version: 'v2' })
    const w = montar()
    const vm = w.vm as unknown as { form: Record<string, unknown> }
    for (const id of CAMPOS) vm.form[id] = `  ${id} de prueba  `
    await w.find('form').trigger('submit')

    expect(guardarConfig).toHaveBeenCalledWith(
      expect.objectContaining(
        Object.fromEntries(CAMPOS.map((id) => [id, `${id} de prueba`])),
      ),
    )
  })

  /** Un campo en blanco viaja como `null`, no como cadena vacía: es lo que el backend guarda. */
  it('un campo en blanco viaja como null', async () => {
    datosActuales = datos()
    guardarConfig.mockResolvedValue({ version: 'v2' })
    const w = montar()
    ;(w.vm as unknown as { form: Record<string, unknown> }).form.cuentaExaminada = '   '
    await w.find('form').trigger('submit')

    expect(guardarConfig).toHaveBeenCalledWith(expect.objectContaining({ cuentaExaminada: null }))
  })

  it('no guarda un campo de la ficha que se pasa del tope, y lo dice junto al campo', async () => {
    datosActuales = datos()
    const w = montar()
    await w.find('#procedimiento').setValue('A'.repeat(5001))
    await w.find('form').trigger('submit')

    expect(guardarConfig).not.toHaveBeenCalled()
    expect(w.text()).toContain('Máximo 5000 caracteres')
  })

  /**
   * Los marcadores de posición dicen **qué va en el campo**, no repiten el caso de la cátedra.
   *
   * Hasta el 2026-09-23 eran sus respuestas literales —activos fijos, escrituras, pólizas de seguro—, y
   * quien probaba cuentas por cobrar leía un texto sobre bienes raíces. Una consigna general sirve en
   * cualquier encargo; un ejemplo de un caso ajeno, solo en ese caso.
   */
  it('los marcadores de posición explican qué va en el campo', () => {
    datosActuales = datos()
    const w = montar()
    const ayuda = (id: string) => w.find(`#${id}`).attributes('placeholder') ?? ''

    expect(ayuda('cuentaExaminada')).toBe(
      'La cuenta o rubro de los estados financieros que se somete a la prueba',
    )
    expect(ayuda('unidadMuestreo')).toContain('Qué es cada elemento de la población')
    expect(ayuda('definicionError')).toContain('Qué hallazgo cuenta como error')
    // La afirmación es la que más se confunde: la lista completa va en su propia ayuda.
    expect(ayuda('objetivoPrueba')).toContain('existencia, integridad, exactitud, valuación')
  })

  it('ningún campo repite el caso de la cátedra', () => {
    datosActuales = datos()
    const w = montar()
    const delCaso =
      /activos fijos|bienes ra|escrituras|pólizas de seguro|recontado|cartas de confirmaci/i
    const contaminados = CAMPOS.filter((id) => delCaso.test(w.find(`#${id}`).attributes('placeholder') ?? ''))

    expect(contaminados).toEqual([])
  })

  /** En solo lectura se ve lo guardado, pero no se puede tocar. */
  it('en solo lectura los campos están deshabilitados', () => {
    datosActuales = datos({ cuentaExaminada: 'Activos fijos' })
    const w = mount(MuestreoConfiguracion, { props: { faseId: 1, bloqueado: true } })

    expect(w.find('#cuentaExaminada').attributes('disabled')).toBeDefined()
  })
})

/**
 * La materialidad de ejecución se sugiere desde 4.1 en cascada: **específica de la cuenta → de desempeño →
 * global** (2026-09-23). Antes se sugería siempre la global, y la específica que 4.1 calcula no alimentaba
 * nada.
 */
describe('MuestreoConfiguracion · la sugerencia sale de la cascada de 4.1', () => {
  /** El caso BEBA: sin redondeos, con dos cuentas específicas. */
  const beba = {
    valorCalculado: 1965925.82,
    valorRedondeado: null,
    valorDesempenoCalculado: 1474444.37,
    valorDesempenoRedondeado: null,
    materialidadesEspecificas: [
      { cuenta: 'Cuenta Corriente Banco Mercantil', saldo: 10255048.79, materialidad: 476243.09, orden: 0 },
      { cuenta: 'Maquinaria', saldo: 18506163.26, materialidad: 639761.38, orden: 1 },
    ],
  }
  const valor = (w: ReturnType<typeof montar>) =>
    (w.find('#materialidadEjecucion').element as HTMLInputElement).value

  it('con la cuenta examinada escrita, toma su materialidad específica y lo dice', () => {
    datosActuales = datos({ materialidadEjecucion: null, cuentaExaminada: 'Maquinaria' })
    materialidad41.value = beba
    const w = montar()

    expect(valor(w)).toContain('639')
    expect(w.find('[data-testid="origen-sugerencia"]').text()).toContain(
      'la materialidad específica de «Maquinaria»',
    )
  })

  it('sin cuenta escrita y con varias específicas, usa la de desempeño y lo dice', () => {
    datosActuales = datos({ materialidadEjecucion: null })
    materialidad41.value = beba
    const w = montar()

    expect(valor(w)).toContain('1.474')
    expect(w.find('[data-testid="origen-sugerencia"]').text()).toContain(
      'la materialidad de desempeño de 4.1',
    )
  })

  it('sin desempeño ni específicas, cae a la global', () => {
    datosActuales = datos({ materialidadEjecucion: null })
    materialidad41.value = { ...beba, valorDesempenoCalculado: null, materialidadesEspecificas: [] }
    const w = montar()

    expect(valor(w)).toContain('1.965')
    expect(w.find('[data-testid="origen-sugerencia"]').text()).toContain('la materialidad global de 4.1')
  })

  /**
   * El caso que el botón resuelve: la sugerencia automática corre una vez al cargar, y ahí la ficha podía
   * estar vacía. Si la cuenta se escribe después, hay que avisar que 4.1 ya calculó su error tolerable.
   */
  it('al escribir la cuenta después, ofrece su materialidad específica', async () => {
    datosActuales = datos({ materialidadEjecucion: null })
    materialidad41.value = beba
    const w = montar()
    expect(w.find('[data-testid="ofrece-especifica"]').exists()).toBe(false)

    ;(w.vm as unknown as Vm).form.cuentaExaminada = 'Maquinaria'
    await w.vm.$nextTick()

    expect(w.find('[data-testid="ofrece-especifica"]').text()).toContain('Maquinaria')
    await w.find('[data-testid="usar-especifica"]').trigger('click')
    expect(valor(w)).toContain('639')
  })

  /** Con el monto ya puesto no hay nada que ofrecer: el aviso desaparece solo. */
  it('no ofrece nada si el campo ya tiene esa misma materialidad', async () => {
    datosActuales = datos({ materialidadEjecucion: null, cuentaExaminada: 'Maquinaria' })
    materialidad41.value = beba
    const w = montar()

    expect(w.find('[data-testid="ofrece-especifica"]').exists()).toBe(false)
  })

  /** Quien revisa tiene que ver lo guardado, no una sugerencia que ni siquiera puede confirmar. */
  it('en solo lectura no sugiere ni ofrece nada', () => {
    datosActuales = datos({ materialidadEjecucion: null, cuentaExaminada: 'Maquinaria' })
    materialidad41.value = beba
    const w = mount(MuestreoConfiguracion, { props: { faseId: 1, bloqueado: true } })

    expect((w.find('#materialidadEjecucion').element as HTMLInputElement).value).toBe('')
    expect(w.find('[data-testid="ofrece-especifica"]').exists()).toBe(false)
  })
})
