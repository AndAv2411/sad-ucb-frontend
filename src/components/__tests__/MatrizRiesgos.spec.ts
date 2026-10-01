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
vi.mock('@/composables/useCiclos', () => ({
  useCiclos: () => ({ data: ref([{ id: 5, nombre: 'Ventas' }]) }),
}))
vi.mock('@/composables/useRiesgos', () => {
  const mutacion = () => ({ mutateAsync: vi.fn<() => Promise<unknown>>(), isPending: ref(false) })
  return {
    useRiesgos: () => ({
      data: ref([]),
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
