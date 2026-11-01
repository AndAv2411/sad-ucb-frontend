import { describe, expect, it, vi } from 'vitest'
import { ref } from 'vue'
import { mount } from '@vue/test-utils'

/**
 * La rúbrica de 4.3 (2026-09-24): de dónde salen los tres niveles que la tabla muestra.
 *
 * Es la tercera de la fase 4, después de los rangos por base de 4.1 y la tabla de factores de 4.2, y sigue
 * el mismo patrón: plegada, arriba del contenido, con los datos que sostienen cada número. Sin ella, el
 * nivel de riesgo aparece en pantalla sin que nadie pueda decir por qué es ese y no otro.
 */
const riesgos = vi.hoisted(() => ({ lista: [] as unknown[] }))

vi.mock('@/composables/useConsultasIa', async () => {
  const { ref } = await import('vue')
  return {
    useUsoConsultasIa: () => ({ uso: ref(undefined), agotadas: ref(false), refrescar: () => undefined }),
  }
})
vi.mock('@/composables/useCiclos', () => ({
  useCiclos: () => ({ data: ref([{ id: 5, nombre: 'Ventas' }]) }),
}))
vi.mock('@/composables/useRiesgos', () => {
  const mutacion = () => ({ mutateAsync: vi.fn<() => Promise<unknown>>(), isPending: ref(false) })
  return {
    useRiesgos: () => ({
      data: ref(riesgos.lista),
      isPending: ref(false),
      isError: ref(false),
      isFetching: ref(false),
      error: ref(null),
      refetch: vi.fn<() => void>(),
    }),
    useCrearRiesgo: mutacion,
    useActualizarRiesgo: mutacion,
    useBorrarRiesgo: mutacion,
  }
})

const MatrizRiesgos = (await import('@/components/fase/MatrizRiesgos.vue')).default

const montar = () => mount(MatrizRiesgos, { props: { faseId: 1 } })

describe('MatrizRiesgos · rúbrica de los niveles', () => {
  it('la rúbrica está arriba del contenido y arranca plegada', () => {
    const w = montar()
    const panel = w.find('details')

    expect(panel.exists()).toBe(true)
    expect(panel.attributes('open')).toBeUndefined()
    expect(panel.text()).toContain('De dónde salen los niveles de riesgo')
  })

  /**
   * Las bandas de la puntuación. El corte del nivel alto está en 12, pero el tramo se muestra como
   * **15–25** y no 13–25: la puntuación es impacto × probabilidad con ambos de 1 a 5, y 13 y 14 no son
   * productos posibles. Mostrar un número que nadie puede sacar sería peor que no mostrar nada.
   */
  it('muestra los tramos del riesgo inherente, solo con puntuaciones alcanzables', () => {
    const t = montar().find('[data-testid="tabla-bandas"]').text()

    expect(t).toContain('1–5')
    expect(t).toContain('6–12')
    expect(t).toContain('15–25')
    expect(t).not.toContain('13–25')
  })

  /**
   * Los nueve casos de la matriz. Es la misma tabla que el backend tiene en
   * `ModeloRiesgoAuditoria`, y la que el 2026-09-24 se decidió **no** alinear con la del papel de la
   * cátedra: si alguien compara los dos resultados, la diferencia sale de acá.
   */
  it('muestra los nueve casos de inherente × control', () => {
    const filas = montar().findAll('[data-testid="tabla-incorreccion"] tbody tr')

    expect(filas).toHaveLength(3)
    // Bajo × (bajo, moderado, alto) → Bajo, Moderado, Moderado.
    expect(filas[0]!.text()).toBe('BajoBajoModeradoModerado')
    // Moderado × … → Moderado, Moderado, Alto.
    expect(filas[1]!.text()).toBe('ModeradoModeradoModeradoAlto')
    // Alto × … → Moderado, Alto, Alto. El control fuerte baja un escalón, no dos.
    expect(filas[2]!.text()).toBe('AltoModeradoAltoAlto')
  })

  /**
   * Solo la norma en que se apoya, sin explicar el porqué de cada casilla: eso es criterio profesional y
   * el usuario pidió que no fuera parte del panel.
   */
  it('cita la norma y no explica el criterio', () => {
    const t = montar().find('details').text()

    expect(t).toContain('Basado en las NIA 315 y 330')
    expect(t).not.toContain('un escalón, no dos')
  })
})

/**
 * Lo escrito en el diálogo, en la tabla (2026-10-13): la justificación del nivel, la estrategia y los comentarios
 * solo se veían con «Editar», y en solo lectura (sub-fase revisada) ese botón no está. Ahora la fila plegada dice
 * qué tiene escrito y se despliega para leerlo.
 */
describe('MatrizRiesgos · detalle desplegable de cada riesgo', () => {
  const riesgo = (extra: Record<string, unknown>) => ({
    id: 1, descripcion: 'Ventas registradas fuera del período', cicloId: null, cicloNombre: null,
    manejoRiesgo: null, impacto: 4, probabilidad: 3, puntuacion: 12, riesgoInherente: 'MODERADO',
    riesgoControl: null, riesgoIncorreccionMaterial: null, riesgoDeteccion: null, estrategiaControl: null,
    comentarios: null, justificacionNivel: null, sugeridoPorIa: false, sinRespaldoNormativo: false,
    justificacionAceptacion: null, referenciaNia: null, creadoEn: '2026-10-13T12:00:00Z', version: 'v1',
    ...extra,
  })
  const cargar = (...lista: unknown[]) => riesgos.lista.splice(0, riesgos.lista.length, ...lista)

  it('plegada muestra las marcas; desplegada, los textos — también en solo lectura', async () => {
    cargar(riesgo({
      justificacionNivel: 'Las ventas son la cuenta más grande.\nY el corte falló el año pasado.',
      estrategiaControl: 'Prueba de corte de los últimos diez días.',
      comentarios: 'Pedir el detalle al contador.',
    }))
    const w = mount(MatrizRiesgos, { props: { faseId: 1, bloqueado: true } })

    expect(w.find('[aria-label="Editar riesgo"]').exists()).toBe(false)
    expect(w.find('[data-testid="marcas-riesgo"]').text()).toBe('Nivel justificadoEstrategiaComentarios')
    expect(w.find('[data-testid="detalle-riesgo-1"]').exists()).toBe(false)

    // La tabla vuelve a dibujar la fila al desplegarla: el botón se busca de nuevo cada vez.
    const boton = () => w.find('[data-testid="desplegar-riesgo"]')
    expect(boton().attributes('aria-expanded')).toBe('false')
    await boton().trigger('click')

    expect(boton().attributes('aria-expanded')).toBe('true')
    const justificacion = w.find('[data-testid="texto-justificacionNivel"]')
    expect(justificacion.find('dt').text()).toBe('Por qué ese nivel')
    expect(justificacion.find('dd').text()).toBe('Las ventas son la cuenta más grande.\nY el corte falló el año pasado.')
    expect(w.find('[data-testid="texto-estrategiaControl"]').text()).toContain('Prueba de corte de los últimos diez días.')
    expect(w.find('[data-testid="texto-comentarios"]').text()).toContain('Pedir el detalle al contador.')

    await boton().trigger('click')
    expect(w.find('[data-testid="detalle-riesgo-1"]').exists()).toBe(false)
  })

  it('marca el riesgo puntuado que no justifica su nivel, y el que no tiene textos no se despliega', () => {
    cargar(riesgo({ id: 1 }), riesgo({ id: 2, impacto: null, probabilidad: null, puntuacion: null }))
    const w = mount(MatrizRiesgos, { props: { faseId: 1 } })

    expect(w.findAll('[data-testid="falta-justificar"]')).toHaveLength(1)
    expect(w.find('[data-testid="desplegar-riesgo"]').exists()).toBe(false)
    expect(w.find('[data-testid="desplegar-todos"]').exists()).toBe(false)
  })

  it('«Desplegar todos» abre los que tienen textos y vuelve a plegarlos', async () => {
    cargar(
      riesgo({ id: 1, comentarios: 'Uno.' }),
      riesgo({ id: 2, estrategiaControl: 'Dos.' }),
      riesgo({ id: 3 }),
    )
    const w = mount(MatrizRiesgos, { props: { faseId: 1 } })
    const todos = () => w.find('[data-testid="desplegar-todos"]')

    expect(todos().text()).toBe('Desplegar todos')
    await todos().trigger('click')
    expect(w.find('[data-testid="detalle-riesgo-1"]').exists()).toBe(true)
    expect(w.find('[data-testid="detalle-riesgo-2"]').exists()).toBe(true)
    expect(w.find('[data-testid="detalle-riesgo-3"]').exists()).toBe(false)

    expect(todos().text()).toBe('Plegar todos')
    await todos().trigger('click')
    expect(w.find('[data-testid="detalle-riesgo-1"]').exists()).toBe(false)
  })
})

describe('MatrizRiesgos en un despliegue sin IA', () => {
  it('con VITE_IA_HABILITADA=false no se ofrece «Sugerencias IA»; con la IA, sí', () => {
    expect(montar().find('[data-testid="abrir-sugerencias"]').exists()).toBe(true)
    vi.stubEnv('VITE_IA_HABILITADA', 'false')
    try {
      expect(montar().find('[data-testid="abrir-sugerencias"]').exists()).toBe(false)
    } finally {
      vi.unstubAllEnvs()
    }
  })
})

