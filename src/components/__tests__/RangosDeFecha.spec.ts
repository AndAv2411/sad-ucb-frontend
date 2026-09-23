import { describe, expect, it, vi } from 'vitest'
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

const TiempoRecursoForm = (await import('@/components/fase/TiempoRecursoForm.vue')).default

/** Los cinco calendarios de 2.2, en el orden en que los arma el `v-for`. */
const ORDEN = [
  'fechaInicio',
  'fechaFin',
  'fechaTrabajoCampoInicio',
  'fechaTrabajoCampoFin',
  'fechaReunionCierreGerencia',
] as const

function montar(datos: Record<string, unknown> = {}) {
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
  const w = mount(TiempoRecursoForm, { props: { faseId: 1 } })
  const pickers = w.findAllComponents(DatePicker)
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
    // El encargo no lo acota: encadenar eso sería suponer cómo trabaja el equipo.
    expect(p.fechaTrabajoCampoInicio.props('minDate')).toBeUndefined()
  })

  it('sin la otra fecha del par no hay tope: el calendario queda entero disponible', () => {
    const p = montar()

    expect(p.fechaInicio.props('maxDate')).toBeUndefined()
    expect(p.fechaFin.props('minDate')).toBeUndefined()
  })

  it('la reunión de cierre no tiene tope por ningún lado', () => {
    const p = montar({ fechaInicio: '2026-01-01', fechaTrabajoCampoFin: '2026-03-01' })

    expect(p.fechaReunionCierreGerencia.props('minDate')).toBeUndefined()
    expect(p.fechaReunionCierreGerencia.props('maxDate')).toBeUndefined()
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
      tope: ':max-date="form.fechaFin ?? undefined"',
    },
    {
      archivo: 'views/proyectos/ProyectoNuevoView.vue',
      campo: 'form.fechaFin',
      tope: ':min-date="form.fechaInicio ?? undefined"',
    },
    {
      archivo: 'components/proyecto/EditarProyecto.vue',
      campo: 'form.fechaInicio',
      tope: ':max-date="form.fechaFin ?? undefined"',
    },
    {
      archivo: 'components/proyecto/EditarProyecto.vue',
      campo: 'form.fechaFin',
      tope: ':min-date="form.fechaInicio ?? undefined"',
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
