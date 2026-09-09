import { describe, expect, it, vi } from 'vitest'
import { ref } from 'vue'
import { mount } from '@vue/test-utils'

/**
 * Que los formularios de 4.1 y 4.2 **no manden lo que la base va a rechazar**.
 *
 * Los dos eran, hasta el 2026-09-08, los únicos formularios del sistema sin
 * ninguna validación de cliente: mandaban lo que se escribiera. Estos tests
 * fijan lo que se agregó, y sobre todo que el error **se vea junto al campo** y
 * no llegue como un toast del servidor —o, peor, como un 500— después de haber
 * intentado guardar.
 *
 * Se mockean los composables porque lo que se prueba es la guarda del
 * formulario, no la ida y vuelta con la API: si `mutateAsync` se llamó, la
 * guarda falló.
 */

const guardarMaterialidad = vi.fn<(body: unknown) => Promise<unknown>>().mockResolvedValue({})
const guardarMuestreo = vi.fn<(body: unknown) => Promise<unknown>>().mockResolvedValue({})
const ejecutarMuestreo = vi.fn<() => Promise<unknown[]>>().mockResolvedValue([])

/** Forma mínima de una query de TanStack, como la consumen estos componentes. */
const query = (data: unknown) => ({
  data: ref(data),
  isPending: ref(false),
  isError: ref(false),
  isFetching: ref(false),
  error: ref(null),
  refetch: vi.fn<() => void>(),
})
const mutacion = (fn: unknown) => ({ mutateAsync: fn, isPending: ref(false) })

vi.mock('@/composables/useMaterialidad', () => ({
  useMaterialidad: () => query({
    empresaPie: false,
    puntoReferencia: '',
    valorBase: null,
    rangoPieMin: null,
    rangoPieMax: null,
    porcentajeSeleccionado: null,
    valorRedondeado: null,
    porcentajeDesempeno: null,
    valorDesempenoRedondeado: null,
    materialidadCriterioMin: null,
    materialidadCriterioMax: null,
    valorCalculado: null,
    valorDesempenoCalculado: null,
  }),
  useGuardarMaterialidad: () => mutacion(guardarMaterialidad),
}))

vi.mock('@/composables/useMuestreo', () => ({
  useConfiguracionMuestreo: () => query({
    valorMonetarioPoblacion: null,
    materialidadEjecucion: null,
    factorConfianza: null,
    justificacionFactorConfianza: null,
    desviacionesEsperadas: null,
    riesgoIncorreccionMaterial: null,
    reduccionRiesgoPruebasControles: null,
    reduccionRiesgoOtrosProcedimientos: null,
    poblacionNombre: 'Cartera',
    totalRegistrosPoblacion: 40,
    totalMontoPoblacion: 1000,
    intervaloMuestreoCalculado: null,
    tamanoMuestra: null,
  }),
  useGuardarConfiguracionMuestreo: () => mutacion(guardarMuestreo),
  useEjecutarMuestreo: () => mutacion(ejecutarMuestreo),
}))

const MaterialidadForm = (await import('@/components/fase/MaterialidadForm.vue')).default
const MuestreoConfiguracion = (await import('@/components/fase/MuestreoConfiguracion.vue')).default

describe('MaterialidadForm · validación', () => {
  /**
   * `materialidad.punto_referencia` es `VARCHAR(60)`. El backend sí valida este
   * campo (400), pero el mensaje llegaría suelto y sin señalar el input.
   */
  it('no guarda si el punto de referencia se pasa de 60 caracteres', async () => {
    const w = mount(MaterialidadForm, { props: { faseId: 1 } })
    await w.find('#puntoReferencia').setValue('A'.repeat(61))
    await w.find('form').trigger('submit')

    expect(guardarMaterialidad).not.toHaveBeenCalled()
    expect(w.text()).toContain('Máximo 60 caracteres')
  })

  it('sí guarda con un punto de referencia normal', async () => {
    guardarMaterialidad.mockClear()
    const w = mount(MaterialidadForm, { props: { faseId: 1 } })
    await w.find('#puntoReferencia').setValue('Ingresos por ventas del ejercicio')
    await w.find('form').trigger('submit')

    expect(guardarMaterialidad).toHaveBeenCalledOnce()
  })

  /** Un rango invertido deja el criterio al revés y el backend no lo detecta. */
  it('no guarda si el rango del criterio está invertido', async () => {
    guardarMaterialidad.mockClear()
    const w = mount(MaterialidadForm, { props: { faseId: 1 } })
    const vm = w.vm as unknown as { form: { rangoPieMin: number; rangoPieMax: number } }
    vm.form.rangoPieMin = 5
    vm.form.rangoPieMax = 3
    await w.find('form').trigger('submit')

    expect(guardarMaterialidad).not.toHaveBeenCalled()
    expect(w.text()).toContain('no puede ser menor que el mínimo')
  })
})

describe('MuestreoConfiguracion · validación', () => {
  /** `muestreo.reduccion_riesgo_pruebas_controles` es `VARCHAR(60)`. */
  it('no guarda si un campo de reducción de riesgo se pasa de 60', async () => {
    guardarMuestreo.mockClear()
    const w = mount(MuestreoConfiguracion, { props: { faseId: 1 } })
    await w.find('#reduccionControles').setValue('A'.repeat(61))
    await w.find('form').trigger('submit')

    expect(guardarMuestreo).not.toHaveBeenCalled()
    expect(w.text()).toContain('Máximo 60 caracteres')
  })

  /** `factor_confianza` es `VARCHAR(20)`, más corto de lo que parece. */
  it('no guarda si el factor de confianza se pasa de 20', async () => {
    guardarMuestreo.mockClear()
    const w = mount(MuestreoConfiguracion, { props: { faseId: 1 } })
    await w.find('#factorConfianza').setValue('A'.repeat(21))
    await w.find('form').trigger('submit')

    expect(guardarMuestreo).not.toHaveBeenCalled()
    expect(w.text()).toContain('Máximo 20 caracteres')
  })

  /**
   * Ejecutar guarda primero, así que si la validación viviera solo en el botón
   * de guardar, este camino la saltearía entera.
   */
  it('tampoco ejecuta el muestreo con la configuración inválida', async () => {
    guardarMuestreo.mockClear()
    ejecutarMuestreo.mockClear()
    const w = mount(MuestreoConfiguracion, { props: { faseId: 1 } })
    await w.find('#factorConfianza').setValue('A'.repeat(21))

    const ejecutarBtn = w
      .findAll('button')
      .find((b) => b.text().includes('Ejecutar'))
    expect(ejecutarBtn, 'debería existir el botón de ejecutar').toBeTruthy()
    await ejecutarBtn!.trigger('click')

    expect(ejecutarMuestreo).not.toHaveBeenCalled()
    expect(guardarMuestreo).not.toHaveBeenCalled()
  })

  it('guarda cuando todo está dentro de los límites', async () => {
    guardarMuestreo.mockClear()
    const w = mount(MuestreoConfiguracion, { props: { faseId: 1 } })
    await w.find('#factorConfianza').setValue('2,31')
    await w.find('#reduccionControles').setValue('Media')
    await w.find('form').trigger('submit')

    expect(guardarMuestreo).toHaveBeenCalledOnce()
  })
})
