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
    rangoDesempenoMin: null,
    rangoDesempenoMax: null,
    porcentajeDesempeno: null,
    valorDesempenoRedondeado: null,
    baseMaterialidadEspecifica: null,
    materialidadesEspecificas: [],
    materialidadCriterioMin: null,
    materialidadCriterioMax: null,
    valorCalculado: null,
    valorDesempenoCalculado: null,
  }),
  useGuardarMaterialidad: () => mutacion(guardarMaterialidad),
  // 4.2 sugiere la materialidad de ejecución desde 4.1; acá no viene al caso (sin sugerencia).
  useMaterialidad41: () => ref(null),
}))

vi.mock('@/composables/useMuestreo', () => ({
  useMuestreo: () =>
    query({
      id: 7,
      faseId: 1,
      nombre: 'Cuentas por cobrar',
      poblacionNombre: 'cartera',
      totalRegistrosPoblacion: 50,
      totalMontoPoblacion: 1000,
      partidasEspecificas: 0,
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
      registrosElegibles: 50,
      ejecutadoEn: null,
      elementosSorteados: 0,
      version: 'v1',
    }),
  useGuardarMuestreo: () => mutacion(guardarMuestreo),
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

describe('MaterialidadForm · % seleccionado dentro del rango PIE', () => {
  type VmMaterialidad = {
    form: { rangoPieMin: number; rangoPieMax: number; porcentajeSeleccionado: number }
  }

  /** El caso que se reportó: 5 % con un rango de 0,5 % a 2 % se podía guardar. */
  it('no guarda un % seleccionado fuera del rango PIE elegido', async () => {
    guardarMaterialidad.mockClear()
    const w = mount(MaterialidadForm, { props: { faseId: 1 } })
    const vm = w.vm as unknown as VmMaterialidad
    vm.form.rangoPieMin = 0.5
    vm.form.rangoPieMax = 2
    vm.form.porcentajeSeleccionado = 5
    await w.find('form').trigger('submit')

    expect(guardarMaterialidad).not.toHaveBeenCalled()
    expect(w.text()).toContain('tiene que estar dentro del rango PIE')
  })

  it('guarda con el % justo en el borde del rango', async () => {
    guardarMaterialidad.mockClear()
    const w = mount(MaterialidadForm, { props: { faseId: 1 } })
    const vm = w.vm as unknown as VmMaterialidad
    vm.form.rangoPieMin = 3
    vm.form.rangoPieMax = 5
    vm.form.porcentajeSeleccionado = 5
    await w.find('form').trigger('submit')

    expect(guardarMaterialidad).toHaveBeenCalledOnce()
  })
})

/**
 * En la materialidad de desempeño se elige primero el rango y después el % usado dentro de él (ejemplo de la
 * cátedra: 70 %–80 %, 75 %). Pedido del usuario, 2026-09-23.
 */
describe('MaterialidadForm · rango de desempeño', () => {
  type Vm = {
    form: { rangoDesempenoMin: number | null; rangoDesempenoMax: number | null; porcentajeDesempeno: number | null }
  }
  const montar = () => {
    guardarMaterialidad.mockClear()
    const w = mount(MaterialidadForm, { props: { faseId: 1 } })
    return { w, vm: w.vm as unknown as Vm }
  }

  it('el ejemplo de la cátedra se guarda: rango 70–80 %, % elegido 75 %', async () => {
    const { w, vm } = montar()
    vm.form.rangoDesempenoMin = 70
    vm.form.rangoDesempenoMax = 80
    vm.form.porcentajeDesempeno = 75
    await w.find('form').trigger('submit')

    expect(guardarMaterialidad).toHaveBeenCalledWith(
      expect.objectContaining({ rangoDesempenoMin: 70, rangoDesempenoMax: 80, porcentajeDesempeno: 0.75 }),
    )
  })

  it('no guarda un % de desempeño fuera del rango elegido', async () => {
    const { w, vm } = montar()
    vm.form.rangoDesempenoMin = 70
    vm.form.rangoDesempenoMax = 80
    vm.form.porcentajeDesempeno = 60
    await w.find('form').trigger('submit')

    expect(guardarMaterialidad).not.toHaveBeenCalled()
    expect(w.text()).toContain('tiene que estar dentro del rango de desempeño')
  })

  /** "Se debe elegir un umbral antes de especificar el usado." */
  it('no guarda un % de desempeño sin haber elegido el rango', async () => {
    const { w, vm } = montar()
    vm.form.porcentajeDesempeno = 75
    await w.find('form').trigger('submit')

    expect(guardarMaterialidad).not.toHaveBeenCalled()
    expect(w.text()).toContain('Elige el rango de desempeño antes de indicar el % usado')
  })

  it('un rango de desempeño invertido no se guarda', async () => {
    const { w, vm } = montar()
    vm.form.rangoDesempenoMin = 80
    vm.form.rangoDesempenoMax = 70
    await w.find('form').trigger('submit')

    expect(guardarMaterialidad).not.toHaveBeenCalled()
    expect(w.text()).toContain('no puede ser menor que el mínimo')
  })

  it('sin % de desempeño, el rango solo se puede guardar', async () => {
    const { w, vm } = montar()
    vm.form.rangoDesempenoMin = 70
    vm.form.rangoDesempenoMax = 80
    await w.find('form').trigger('submit')

    expect(guardarMaterialidad).toHaveBeenCalledOnce()
  })
})

describe('MuestreoConfiguracion · validación', () => {
  type Vm = { form: { tamanoMuestra: number | null; registroDesde: number | null; registroHasta: number | null } }

  /** `muestreo.justificacion` es `TEXT`: el tope de 5000 es de la UI, no de la base. */
  it('no guarda si la justificación se pasa de 5000', async () => {
    guardarMuestreo.mockClear()
    const w = mount(MuestreoConfiguracion, { props: { muestreoId: 7 } })
    await w.find('#justificacion').setValue('A'.repeat(5001))
    await w.find('form').trigger('submit')

    expect(guardarMuestreo).not.toHaveBeenCalled()
    expect(w.text()).toContain('Máximo 5000 caracteres')
  })

  it('no guarda un rango invertido, y lo dice junto al registro final', async () => {
    guardarMuestreo.mockClear()
    const w = mount(MuestreoConfiguracion, { props: { muestreoId: 7 } })
    const vm = w.vm as unknown as Vm
    vm.form.registroDesde = 20
    vm.form.registroHasta = 5
    await w.find('form').trigger('submit')

    expect(guardarMuestreo).not.toHaveBeenCalled()
    expect(w.text()).toContain('El registro final no puede ser anterior al inicial')
  })

  /** Sortear guarda primero: si la validación viviera solo en "Guardar", este camino la saltearía. */
  it('no sortea sin tamaño, y tampoco guarda', async () => {
    guardarMuestreo.mockClear()
    ejecutarMuestreo.mockClear()
    const w = mount(MuestreoConfiguracion, { props: { muestreoId: 7 } })
    await w.find('[data-testid="sortear"]').trigger('click')

    expect(guardarMuestreo).not.toHaveBeenCalled()
    expect(ejecutarMuestreo).not.toHaveBeenCalled()
    expect(w.text()).toContain('Indica cuántos registros sortear')
  })

  it('no sortea un registro final más allá de la población', async () => {
    ejecutarMuestreo.mockClear()
    const w = mount(MuestreoConfiguracion, { props: { muestreoId: 7 } })
    const vm = w.vm as unknown as Vm
    vm.form.tamanoMuestra = 5
    vm.form.registroHasta = 80
    await w.find('[data-testid="sortear"]').trigger('click')

    expect(ejecutarMuestreo).not.toHaveBeenCalled()
    expect(w.text()).toContain('La población tiene 50 registros')
  })
})
