import { describe, expect, it } from 'vitest'
import { mount } from '@vue/test-utils'
import EstadoVacio from '@/components/EstadoVacio.vue'

/**
 * `<EstadoVacio>` es el estado vacío de toda la aplicación, igual que
 * `<ErrorDeCarga>` es el error de toda la aplicación.
 *
 * Lo que se protege es lo que lo distingue de un `<p>` suelto: que explique qué
 * falta, que pueda ofrecer la acción para llenarlo, y que el icono no ensucie
 * lo que oye un lector de pantalla.
 */
interface Props {
  icono: string
  titulo: string
  detalle?: string
  compacto?: boolean
  enmarcado?: boolean
}

const montar = (props: Props, slots = {}) =>
  mount(EstadoVacio, { props, slots })

describe('EstadoVacio', () => {
  it('muestra el título', () => {
    expect(montar({ icono: 'pi pi-inbox', titulo: 'Sin competidores' }).text()).toContain(
      'Sin competidores',
    )
  })

  it('muestra el detalle cuando se le da uno', () => {
    const w = montar({
      icono: 'pi pi-inbox',
      titulo: 'Sin competidores',
      detalle: 'Agregá los del sector.',
    })
    expect(w.text()).toContain('Agregá los del sector.')
  })

  it('sin detalle no deja un párrafo vacío', () => {
    const w = montar({ icono: 'pi pi-inbox', titulo: 'Sin competidores' })
    expect(w.findAll('p')).toHaveLength(1)
  })

  /** El icono repite lo que el título ya dice: anunciarlo solo estorba. */
  it('esconde el icono del lector de pantalla', () => {
    const w = montar({ icono: 'pi pi-folder-open', titulo: 'Vacío' })
    const icono = w.find('i')
    expect(icono.attributes('aria-hidden')).toBe('true')
    expect(icono.classes()).toContain('pi-folder-open')
  })

  it('deja poner la acción que saca al usuario del estado vacío', () => {
    const w = montar(
      { icono: 'pi pi-inbox', titulo: 'Vacío' },
      { default: '<button>Crear el primero</button>' },
    )
    expect(w.text()).toContain('Crear el primero')
  })

  /** Sin slot no debería quedar el contenedor de la acción ocupando espacio. */
  it('no reserva sitio para una acción que no existe', () => {
    const w = montar({ icono: 'pi pi-inbox', titulo: 'Vacío' })
    expect(w.findAll('div')).toHaveLength(1)
  })

  it('el recuadro punteado es opcional', () => {
    const suelto = montar({ icono: 'pi pi-inbox', titulo: 'Vacío' })
    const enmarcado = montar({ icono: 'pi pi-inbox', titulo: 'Vacío', enmarcado: true })
    expect(suelto.classes()).not.toContain('border-dashed')
    expect(enmarcado.classes()).toContain('border-dashed')
  })
})
