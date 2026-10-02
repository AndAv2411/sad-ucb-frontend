import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import fs from 'node:fs'
import path from 'node:path'
import { ref } from 'vue'
import { mount } from '@vue/test-utils'
import DatePicker from 'primevue/datepicker'

/**
 * Los calendarios de un rango se limitan entre sí (pedido del usuario, 2026-09-22).
 *
 * Antes se podía elegir un fin anterior al inicio y enterarse recién al guardar,
 * cuando el backend respondía 400. Ahora el día inválido no se puede ni elegir:
 * el calendario lo muestra deshabilitado.
 *
 * Lo que se comprueba es que cada `DatePicker` reciba el tope de su pareja, que
 * es de donde PrimeVue saca los días que deshabilita. Es la traducción más
 * cercana a "no deja elegirlo" sin abrir el calendario y pulsar celdas, que
 * probaría el widget de PrimeVue y no este código.
 *
 * Son **dos pares** —el encargo y el trabajo de campo— y nada más: la reunión de
 * cierre queda libre a propósito. Si algún día se encadena, hay un caso acá que
 * lo va a decir.
 */
const guardar = vi.fn<(body: unknown) => Promise<unknown>>()

let datosActuales: Record<string, unknown> | undefined
let proyectoActual: Record<string, unknown> | undefined

vi.mock('@/composables/useTiempoRecurso', () => ({
  useTiempoRecurso: () => ({
    data: ref(datosActuales),
    isPending: ref(false),
    isError: ref(false),
    isFetching: ref(false),
    refetch: vi.fn<() => void>(),
  }),
  useGuardarTiempoRecurso: () => ({ mutateAsync: guardar, isPending: ref(false) }),
}))

vi.mock('@/composables/useProyectos', () => ({
  useProyecto: () => ({ data: ref(proyectoActual) }),
}))

const TiempoRecursoForm = (await import('@/components/fase/TiempoRecursoForm.vue')).default

/** Los cinco calendarios de 2.2, en el orden en que los arma el `v-for`. */
const ORDEN = [
  'fechaInicio',
  'fechaFin',
  'fechaTrabajoCampoInicio',
  'fechaTrabajoCampoFin',
  'fechaReunionCierreGerencia',
] as const

const PISO = new Date(2000, 0, 1)
const TECHO = new Date(2036, 9, 1)

/** "Hoy" fijo: la regla del inicio depende de la fecha. */
beforeEach(() => {
  vi.useFakeTimers({ toFake: ['Date'] })
  vi.setSystemTime(new Date(2026, 9, 1, 15, 30))
  proyectoActual = undefined
  guardar.mockReset()
  guardar.mockResolvedValue({})
})
afterEach(() => vi.useRealTimers())

function montarFormulario(datos: Record<string, unknown> = {}) {
  datosActuales = {
    presupuesto: null,
    moneda: null,
    fechaInicio: null,
    fechaFin: null,
    fechaTrabajoCampoInicio: null,
    fechaTrabajoCampoFin: null,
    fechaReunionCierreGerencia: null,
    sucursales: [],
    entregables: [],
    version: 'v1',
    ...datos,
  }
  return mount(TiempoRecursoForm, { props: { faseId: 1, proyectoId: 7 } })
}

function montar(datos: Record<string, unknown> = {}) {
  const pickers = montarFormulario(datos).findAllComponents(DatePicker)
  return Object.fromEntries(ORDEN.map((clave, i) => [clave, pickers[i]])) as Record<
    (typeof ORDEN)[number],
    (typeof pickers)[number]
  >
}

describe('TiempoRecursoForm · rangos de fecha', () => {
  it('el fin del encargo no deja elegir nada anterior al inicio', () => {
    const p = montar({ fechaInicio: '2026-03-10' })

    expect(p.fechaFin.props('minDate')).toEqual(new Date(2026, 2, 10))
  })

  it('el inicio del encargo no deja elegir nada posterior al fin', () => {
    const p = montar({ fechaFin: '2026-06-30' })

    expect(p.fechaInicio.props('maxDate')).toEqual(new Date(2026, 5, 30))
  })

  it('el trabajo de campo se limita a sí mismo, no al encargo', () => {
    const p = montar({ fechaInicio: '2026-01-01', fechaTrabajoCampoInicio: '2026-02-05' })

    expect(p.fechaTrabajoCampoFin.props('minDate')).toEqual(new Date(2026, 1, 5))
    // El encargo no lo acota: encadenar eso sería suponer cómo trabaja el equipo. Solo el piso general.
    expect(p.fechaTrabajoCampoInicio.props('minDate')).toEqual(PISO)
  })

  /** Sin la otra punta, solo el piso (01/01/2000) y el techo (diez años desde hoy, 01/10/2036). */
  it('sin la otra fecha del par, el calendario va del piso al techo', () => {
    const p = montar()

    expect(p.fechaInicio.props('maxDate')).toEqual(TECHO)
    expect(p.fechaFin.props('minDate')).toEqual(PISO)
    expect(p.fechaFin.props('maxDate')).toEqual(TECHO)
  })

  it('un rango no dura más de cinco años: el fin se corta, y el inicio también', () => {
    const p = montar({ fechaInicio: '2026-11-01', fechaTrabajoCampoFin: '2034-06-30' })

    expect(p.fechaFin.props('maxDate')).toEqual(new Date(2031, 10, 1))
    expect(p.fechaTrabajoCampoInicio.props('minDate')).toEqual(new Date(2029, 5, 30))
  })

  it('el inicio del encargo no deja elegir nada anterior a hoy', () => {
    const p = montar()

    expect(p.fechaInicio.props('minDate')).toEqual(new Date(2026, 9, 1))
  })

  /** Un encargo que ya empezó tiene que poder volver a guardarse sin moverle la fecha. */
  it('un inicio ya guardado en el pasado se puede conservar', () => {
    const p = montar({ fechaInicio: '2026-03-10' })

    expect(p.fechaInicio.props('minDate')).toEqual(new Date(2026, 2, 10))
  })

  it('no guarda un inicio anterior a hoy escrito a mano', async () => {
    const w = montarFormulario()
    const picker = w.findAllComponents(DatePicker)[0]!
    picker.vm.$emit('update:modelValue', new Date(2026, 8, 15))
    await w.vm.$nextTick()
    await w.find('form').trigger('submit')
    await w.vm.$nextTick()

    expect(guardar).not.toHaveBeenCalled()
    expect(w.text()).toContain('La fecha de inicio no puede ser anterior a hoy')
  })

  it('la reunión de cierre solo tiene el piso y el techo', () => {
    const p = montar({ fechaInicio: '2026-01-01', fechaTrabajoCampoFin: '2026-03-01' })

    expect(p.fechaReunionCierreGerencia.props('minDate')).toEqual(PISO)
    expect(p.fechaReunionCierreGerencia.props('maxDate')).toEqual(TECHO)
  })
})

/**
 * Los otros tres rangos de la aplicacion: el periodo del proyecto (en dos
 * pantallas) y el filtro de la bitacora.
 *
 * Se leen los `.vue` en vez de montarlos porque montarlos arrastra router,
 * query y sesion para comprobar dos atributos. Lo que se quiere atajar es que
 * alguien los borre al editar el formulario, y para eso alcanza con mirar el
 * archivo -mismo criterio que `invariantesDeFormulario`-.
 */
describe('los demas rangos de fecha llevan sus topes', () => {
  const CASOS = [
    {
      archivo: 'views/proyectos/ProyectoNuevoView.vue',
      campo: 'form.fechaInicio',
      tope: ':min-date="topes.inicioMin"',
    },
    {
      archivo: 'views/proyectos/ProyectoNuevoView.vue',
      campo: 'form.fechaInicio',
      tope: ':max-date="topes.inicioMax"',
    },
    {
      archivo: 'views/proyectos/ProyectoNuevoView.vue',
      campo: 'form.fechaFin',
      tope: ':min-date="topes.finMin"',
    },
    {
      archivo: 'views/proyectos/ProyectoNuevoView.vue',
      campo: 'form.fechaFin',
      tope: ':max-date="topes.finMax"',
    },
    {
      archivo: 'views/proyectos/ProyectoNuevoView.vue',
      campo: 'topes',
      tope: 'topesDeRango(form.fechaInicio, form.fechaFin, hoy())',
    },
    {
      archivo: 'components/proyecto/EditarProyecto.vue',
      campo: 'form.fechaInicio',
      tope: ':min-date="topes.inicioMin"',
    },
    {
      archivo: 'components/proyecto/EditarProyecto.vue',
      campo: 'form.fechaInicio',
      tope: ':max-date="topes.inicioMax"',
    },
    {
      archivo: 'components/proyecto/EditarProyecto.vue',
      campo: 'form.fechaFin',
      tope: ':min-date="topes.finMin"',
    },
    {
      archivo: 'components/proyecto/EditarProyecto.vue',
      campo: 'form.fechaFin',
      tope: ':max-date="topes.finMax"',
    },
    {
      archivo: 'views/auditoria/BitacoraView.vue',
      campo: '"desde"',
      tope: ':max-date="hasta ?? undefined"',
    },
    {
      archivo: 'views/auditoria/BitacoraView.vue',
      campo: '"hasta"',
      tope: ':min-date="desde ?? undefined"',
    },
  ]

  it.each(CASOS)('$archivo · $campo', ({ archivo, tope }) => {
    const texto = fs.readFileSync(path.resolve(process.cwd(), 'src', archivo), 'utf8')

    expect(texto).toContain(tope)
  })
})

/** La primera vez, 2.2 trae lo que ya se cargó al crear el proyecto (pedido del autor, 2026-10-01). */
describe('TiempoRecursoForm · valores del proyecto', () => {
  const PROYECTO = { id: 7, fechaInicio: '2026-11-02', fechaFin: '2027-02-26', moneda: 'USD' }

  it('si la sub-fase nunca se guardó, trae el inicio, el fin y la moneda, y lo avisa', () => {
    proyectoActual = PROYECTO
    const w = montarFormulario({ version: null })
    const pickers = w.findAllComponents(DatePicker)

    expect(pickers[0]!.props('modelValue')).toEqual(new Date(2026, 10, 2))
    expect(pickers[1]!.props('modelValue')).toEqual(new Date(2027, 1, 26))
    expect(w.find('[data-testid="traido-del-proyecto"]').exists()).toBe(true)
  })

  it('lo traído se manda al guardar', async () => {
    proyectoActual = PROYECTO
    const w = montarFormulario({ version: null })
    await w.find('form').trigger('submit')
    await w.vm.$nextTick()

    expect(guardar).toHaveBeenCalledWith(
      expect.objectContaining({ fechaInicio: '2026-11-02', fechaFin: '2027-02-26', moneda: 'USD' }),
    )
  })

  it('si ya se guardó una vez, respeta lo guardado aunque esté vacío', () => {
    proyectoActual = PROYECTO
    const w = montarFormulario({ version: 'v1' })

    expect(w.findAllComponents(DatePicker)[0]!.props('modelValue')).toBeNull()
    expect(w.find('[data-testid="traido-del-proyecto"]').exists()).toBe(false)
  })

  /** El proyecto empezó antes de hoy: su fecha es la del encargo, no un error del usuario. */
  it('el inicio del proyecto, aunque sea pasado, se puede conservar', () => {
    proyectoActual = { ...PROYECTO, fechaInicio: '2026-09-01' }
    const p = montar({ version: null })

    expect(p.fechaInicio.props('minDate')).toEqual(new Date(2026, 8, 1))
  })
})
