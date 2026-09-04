import { describe, expect, it } from 'vitest'
import { mount } from '@vue/test-utils'
import EstadoFaseTag from '@/components/EstadoFaseTag.vue'
import type { EstadoFase } from '@/types/domain'

/**
 * Etiqueta de estado de una sub-fase.
 *
 * Aparece en el índice del proyecto (11 veces por pantalla) y en el encabezado
 * de cada fase: es la señal más repetida de toda la app, así que tiene que
 * hablar el idioma del usuario y no el del backend.
 */
function montar(estado: EstadoFase) {
  return mount(EstadoFaseTag, { props: { estado } })
}

describe('EstadoFaseTag', () => {
  /**
   * `null` es el caso que más fácil se rompe: no significa "sin dato" ni "error
   * al cargar", significa que la fase todavía no se empezó. Si el componente lo
   * tratara como ausencia y no renderizara nada, una fase recién creada
   * aparecería sin ninguna etiqueta y parecería un fallo de carga.
   */
  it('pinta un tag también cuando el estado es null', () => {
    const w = montar(null)
    expect(w.findComponent({ name: 'Tag' }).exists()).toBe(true)
    expect(w.text()).toBe('Por iniciar')
  })

  /**
   * Traducción del enum a lenguaje de auditoría. Notar que `PREPARADO` se
   * muestra como "En revisión": el nombre técnico describe lo que hizo el
   * operativo, pero al usuario le importa que la fase está esperando al revisor.
   */
  it('usa la etiqueta de UI, no el valor crudo del backend', () => {
    expect(montar('PREPARADO').text()).toBe('En revisión')
    expect(montar('APROBADO').text()).toBe('Aprobado')
    expect(montar('OBSERVADO').text()).toBe('Observado')
  })

  /**
   * El color es información, no decoración: verde para aprobado, rojo para
   * observado. En un índice de 11 filas es lo que permite ubicar de un vistazo
   * qué necesita atención.
   */
  it('pasa la severidad correspondiente al Tag', () => {
    expect(montar('APROBADO').findComponent({ name: 'Tag' }).props('severity')).toBe('success')
    expect(montar('OBSERVADO').findComponent({ name: 'Tag' }).props('severity')).toBe('danger')
  })
})
