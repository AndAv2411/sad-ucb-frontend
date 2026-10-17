import { describe, expect, it, vi } from 'vitest'
import { ref } from 'vue'
import { mount } from '@vue/test-utils'

/**
 * El mapa de calor de 4.3 (2026-09-28). El tamaño se verificó en el navegador a
 * tres anchos —las celdas crecen, la leyenda pasa al costado en pantallas
 * anchas y en un teléfono nada se desborda—, que es donde se puede medir. Acá se
 * fija lo que un cambio de estilos podría borrar sin que nadie lo note.
 */
const celdas = ref([
  { impacto: 5, probabilidad: 4, cantidadRiesgos: 2 },
  { impacto: 2, probabilidad: 1, cantidadRiesgos: 1 },
])

vi.mock('@/composables/useRiesgos', () => ({
  useMapaCalor: () => ({ data: celdas, isPending: ref(false), isError: ref(false), refetch: vi.fn<() => void>() }),
}))

vi.mock('@/composables/useCiclos', () => ({
  useCiclos: () => ({ data: ref([{ id: 5, nombre: 'Ventas' }]) }),
}))

const MapaCalorRiesgos = (await import('@/components/fase/MapaCalorRiesgos.vue')).default

const montar = () => mount(MapaCalorRiesgos, { props: { faseId: 1 } })

describe('MapaCalorRiesgos', () => {
  /**
   * Antes solo se veían los números del 1 al 5 en las dos direcciones, y cuál
   * eje era el impacto lo decía únicamente un texto para lectores de pantalla.
   */
  it('los dos ejes tienen título visible', () => {
    const w = montar()
    expect(w.find('[data-testid="eje-probabilidad"]').text()).toContain('Probabilidad')
    expect(w.find('[data-testid="eje-impacto"]').text()).toContain('Impacto')
  })

  it('dibuja las 25 celdas, con los riesgos donde caen', () => {
    const w = montar()
    const tds = w.findAll('[data-testid="mapa"] tbody td')
    expect(tds).toHaveLength(25)
    // Primera fila = impacto 5; cuarta columna = probabilidad 4.
    expect(tds[3]!.text()).toMatch(/^2\s*20/)
  })

  it('la leyenda muestra los rangos de cada banda', () => {
    const leyenda = montar().find('[data-testid="leyenda"]').text()
    expect(leyenda).toContain('Bajo')
    expect(leyenda).toContain('Moderado')
    expect(leyenda).toContain('Alto')
    expect(leyenda).toMatch(/15.25/)
  })
})
