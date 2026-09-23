import { beforeEach, describe, expect, it, vi } from 'vitest'
import { ref } from 'vue'
import { mount } from '@vue/test-utils'

/**
 * La precarga del valor monetario de la población (2026-09-21): antes había
 * que escribirlo a mano aunque ya se conociera por la población subida, y si
 * no, "Ejecutar muestreo" respondía 400. Ahora se sugiere solo.
 *
 * Lo que importa de esta prueba no es que el número aparezca —eso lo ve
 * cualquiera abriendo la pantalla— sino que la sugerencia se registre como un
 * cambio sin guardar de verdad, y no como si ya viniera persistida: es lo que
 * hace que "Marcar preparada" la guarde y que no se pierda en silencio.
 */
const guardarConfig = vi.fn<(body: unknown) => Promise<{ version: string }>>()
const ejecutar = vi.fn<() => Promise<unknown[]>>()

function datos(extra: Record<string, unknown> = {}) {
  return {
    valorMonetarioPoblacion: null,
    materialidadEjecucion: 500,
    factorConfianza: null,
    justificacionFactorConfianza: null,
    desviacionesEsperadas: null,
    riesgoIncorreccionMaterial: null,
    reduccionRiesgoPruebasControles: null,
    reduccionRiesgoOtrosProcedimientos: null,
    version: 'v1',
    poblacionNombre: 'Cuentas por cobrar',
    totalRegistrosPoblacion: 40,
    totalMontoPoblacion: 900000,
    intervaloMuestreoCalculado: null,
    tamanoMuestra: null,
    ...extra,
  }
}

let datosActuales = datos()

beforeEach(() => {
  globalCalculada.value = null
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
 * La materialidad global calculada de 4.1, que 4.2 sugiere como materialidad de ejecución. Es una `ref`
 * que cada test fija: la real la saca de dos consultas (índice de fases y materialidad de 4.1), que acá
 * no vienen al caso.
 */
const globalCalculada = ref<number | null>(null)
vi.mock('@/composables/useMaterialidad', () => ({
  useMaterialidadGlobalCalculada: () => globalCalculada,
}))

// Sin proyectoId no se monta: evita que la sugerencia de riesgo de la 4.3 pida datos que no vienen al caso.
const MuestreoConfiguracion = (await import('@/components/fase/MuestreoConfiguracion.vue')).default

function montar() {
  return mount(MuestreoConfiguracion, { props: { faseId: 1 } })
}

describe('MuestreoConfiguracion · precarga del valor monetario', () => {
  it('sugiere el total de la población cuando el valor está vacío', () => {
    datosActuales = datos()
    const w = montar()

    // El id va directo en el <input> que PrimeVue arma, no en un contenedor.
    const input = w.find('#valorMonetario')
    expect((input.element as HTMLInputElement).value).toContain('900')
  })

  it('avisa que es una sugerencia, no un dato guardado', () => {
    datosActuales = datos()
    const w = montar()

    expect(w.text()).toMatch(/sugerido a partir del total/i)
  })

  /**
   * El punto central. Se pulsa "Guardar" en vez de inspeccionar el estado
   * interno del componente: lo que importa es que el body que sale hacia el
   * backend lleve la sugerencia, que es justo lo que pasaría automáticamente
   * al marcar la fase preparada (mismo mecanismo, `useCambiosSinGuardar`).
   */
  it('la sugerencia se guarda con el resto del formulario', async () => {
    datosActuales = datos()
    guardarConfig.mockResolvedValue({ version: 'v2' })
    const w = montar()

    await w.find('form').trigger('submit')

    expect(guardarConfig).toHaveBeenCalledWith(expect.objectContaining({ valorMonetarioPoblacion: 900000 }))
  })

  it('no sugiere nada si el valor ya está escrito', () => {
    datosActuales = datos({ valorMonetarioPoblacion: 123456 })
    const w = montar()

    const input = w.find('#valorMonetario')
    expect((input.element as HTMLInputElement).value).toContain('123')
    expect(w.text()).not.toMatch(/sugerido a partir del total/i)
  })

  /**
   * Encontrado mirando la pantalla real, no los tests: el administrador abría
   * una sub-fase ajena en solo lectura y veía el número sugerido como si fuera
   * el dato guardado. Quien revisa tiene que ver lo que está persistido — no
   * una sugerencia que nadie confirmó y que él ni siquiera puede guardar.
   */
  it('no sugiere nada en solo lectura: quien revisa ve lo que está guardado', () => {
    datosActuales = datos()
    const w = mount(MuestreoConfiguracion, { props: { faseId: 1, bloqueado: true } })

    const input = w.find('#valorMonetario')
    expect((input.element as HTMLInputElement).value).toBe('')
    expect(w.text()).not.toMatch(/sugerido a partir del total/i)
  })

  it('no sugiere nada si todavía no se conoce el total de la población', () => {
    datosActuales = datos({ totalMontoPoblacion: null })
    const w = montar()

    const input = w.find('#valorMonetario')
    expect((input.element as HTMLInputElement).value).toBe('')
    expect(w.text()).not.toMatch(/sugerido a partir del total/i)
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
    globalCalculada.value = 487500
    const w = montar()

    expect(valor(w)).toContain('487')
    expect(w.text()).toMatch(/sugerida: la materialidad global calculada en 4\.1/i)
  })

  /** "Sigue editable": es una sugerencia, no un enlace. */
  it('deja el campo editable', () => {
    datosActuales = datos({ materialidadEjecucion: null })
    globalCalculada.value = 487500
    const w = montar()

    expect(w.find('#materialidadEjecucion').attributes('disabled')).toBeUndefined()
  })

  /** Lo que el auditor ya confirmó no se pisa, aunque 4.1 haya cambiado después. */
  it('no pisa una materialidad ya guardada', () => {
    datosActuales = datos({ materialidadEjecucion: 15000 })
    globalCalculada.value = 487500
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

    globalCalculada.value = 487500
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
    globalCalculada.value = 487500
    const w = mount(MuestreoConfiguracion, { props: { faseId: 1, bloqueado: true } })

    expect(valor(w)).toBe('')
  })

  /** Como el valor monetario: cuenta como cambio sin guardar de verdad y viaja al backend. */
  it('la sugerencia se guarda con el resto del formulario', async () => {
    datosActuales = datos({ materialidadEjecucion: null })
    globalCalculada.value = 487500
    guardarConfig.mockResolvedValue({ version: 'v2' })
    const w = montar()

    await w.find('form').trigger('submit')

    expect(guardarConfig).toHaveBeenCalledWith(expect.objectContaining({ materialidadEjecucion: 487500 }))
  })

  /** Si el auditor la borra a propósito, no vuelve a aparecer sola cuando cambia 4.1. */
  it('no reaparece si el auditor la borra', async () => {
    datosActuales = datos({ materialidadEjecucion: null })
    globalCalculada.value = 487500
    const w = montar()
    expect(valor(w)).toContain('487')

    const input = w.find('#materialidadEjecucion')
    ;(input.element as HTMLInputElement).value = ''
    await input.trigger('input')
    await input.trigger('blur')
    globalCalculada.value = 500000
    await w.vm.$nextTick()

    expect(valor(w)).toBe('')
  })
})
