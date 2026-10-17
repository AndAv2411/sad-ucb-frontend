import { beforeEach, describe, expect, it, vi } from 'vitest'
import { mount } from '@vue/test-utils'
import { nextTick, ref } from 'vue'
import { crearRegistroFormularios } from '@/composables/useCambiosSinGuardar'

const toastExito = vi.fn<(d: string, s?: string) => void>()
const toastAdvertencia = vi.fn<(d: string, s?: string) => void>()
vi.mock('@/lib/toast', () => ({
  toastExito: (d: string, s?: string) => toastExito(d, s),
  toastAdvertencia: (d: string, s?: string) => toastAdvertencia(d, s),
}))

const BarraCambiosSinGuardar = (await import('@/components/fase/BarraCambiosSinGuardar.vue')).default

/** Aviso flotante de cambios sin guardar (B2 ampliado, 2026-10-02). */
beforeEach(() => {
  toastExito.mockReset()
  toastAdvertencia.mockReset()
})

function montar() {
  const registro = crearRegistroFormularios()
  const w = mount(BarraCambiosSinGuardar, { props: { registro } })
  return { registro, w }
}

describe('BarraCambiosSinGuardar', () => {
  it('aparece cuando un formulario tiene cambios y se va cuando ya no', async () => {
    const { registro, w } = montar()
    const cambios = ref(false)
    registro.registrar({ hayCambios: () => cambios.value, guardar: async () => true })
    await nextTick()
    expect(w.find('[data-testid="barra-cambios"]').exists()).toBe(false)

    cambios.value = true
    await nextTick()
    expect(w.find('[data-testid="barra-cambios"]').text()).toContain('Cambios sin guardar')

    cambios.value = false
    await nextTick()
    expect(w.find('[data-testid="barra-cambios"]').exists()).toBe(false)
  })

  /** El registro es reactivo: un formulario que se monta después también cuenta. */
  it('se entera de un formulario que se registra después', async () => {
    const { registro, w } = montar()
    await nextTick()
    registro.registrar({ hayCambios: () => true, guardar: async () => true })
    await nextTick()
    expect(w.find('[data-testid="barra-cambios"]').exists()).toBe(true)
  })

  it('«Guardar» guarda todos los formularios con cambios y lo confirma', async () => {
    const { registro, w } = montar()
    const cambios = ref(true)
    const guardar = vi.fn<() => Promise<boolean>>(async () => {
      cambios.value = false
      return true
    })
    registro.registrar({ hayCambios: () => cambios.value, guardar })
    await nextTick()

    await w.find('[data-testid="guardar-cambios"]').trigger('click')
    await nextTick()
    await nextTick()

    expect(guardar).toHaveBeenCalledTimes(1)
    expect(toastExito).toHaveBeenCalledWith('Se guardaron los cambios.', 'Guardado')
    expect(w.find('[data-testid="barra-cambios"]').exists()).toBe(false)
  })

  it('si un formulario no se pudo guardar, avisa que hay que revisarlo y se queda', async () => {
    const { registro, w } = montar()
    registro.registrar({ hayCambios: () => true, guardar: async () => false })
    await nextTick()

    await w.find('[data-testid="guardar-cambios"]').trigger('click')
    await nextTick()
    await nextTick()

    expect(toastAdvertencia).toHaveBeenCalledWith(
      'Revisa los campos marcados en rojo y vuelve a guardar.',
      'No se pudo guardar',
    )
    expect(w.find('[data-testid="barra-cambios"]').exists()).toBe(true)
  })
})
