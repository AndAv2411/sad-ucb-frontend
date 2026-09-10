import { describe, expect, it, vi } from 'vitest'
import { mount } from '@vue/test-utils'
import { nextTick } from 'vue'
import EstadoFaseTag from '@/components/EstadoFaseTag.vue'
import type { EstadoFase } from '@/types/domain'

/**
 * El resaltado al cambiar de estado.
 *
 * Existe porque aprobar una fase confirma por tres vías que **no coinciden en
 * el tiempo** (el diálogo se cierra, sale un toast lejos de acá, y el tag
 * cambia recién con el refetch), y es fácil no ver ninguna.
 *
 * Lo delicado no es que resalte, sino **cuándo no debe hacerlo**: si destellara
 * en el primer render, cada carga de la pantalla parpadearía sola.
 */
const montar = (estado: EstadoFase, destacarCambios = false) =>
  mount(EstadoFaseTag, { props: { estado, destacarCambios } })

/** Espera al `requestAnimationFrame` que reinicia la animación. */
async function pasarFrame() {
  await nextTick()
  await new Promise((r) => requestAnimationFrame(() => r(null)))
  await nextTick()
}

describe('EstadoFaseTag', () => {
  it('siempre pinta un tag: null es "Por iniciar", no ausencia de dato', () => {
    expect(montar(null).text()).toBeTruthy()
  })

  it('no resalta en el primer render', async () => {
    const w = montar('PREPARADO', true)
    await pasarFrame()
    expect(w.classes()).not.toContain('destacar')
  })

  it('resalta cuando el estado cambia', async () => {
    const w = montar('PREPARADO', true)
    await w.setProps({ estado: 'APROBADO' })
    await pasarFrame()
    expect(w.classes()).toContain('destacar')
  })

  /** En un listado el tag es un dato más: un destello ahí sería ruido. */
  it('no resalta si no se pidió', async () => {
    const w = montar('PREPARADO')
    await w.setProps({ estado: 'APROBADO' })
    await pasarFrame()
    expect(w.classes()).not.toContain('destacar')
  })

  it('no resalta si le vuelven a pasar el mismo estado', async () => {
    const w = montar('APROBADO', true)
    await w.setProps({ estado: 'APROBADO' })
    await pasarFrame()
    expect(w.classes()).not.toContain('destacar')
  })

  it('el resaltado se apaga solo', async () => {
    vi.useFakeTimers()
    const w = montar('PREPARADO', true)
    await w.setProps({ estado: 'APROBADO' })
    // `requestAnimationFrame` con temporizadores falsos no corre solo.
    vi.advanceTimersByTime(20)
    await nextTick()
    vi.advanceTimersByTime(1000)
    await nextTick()
    expect(w.classes()).not.toContain('destacar')
    vi.useRealTimers()
  })
})
