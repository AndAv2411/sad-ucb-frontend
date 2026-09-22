import { beforeEach, describe, expect, it, vi } from 'vitest'
import { mount } from '@vue/test-utils'
import { nextTick, ref } from 'vue'

/**
 * Cambiar de paso en 4.2 no puede descartar en silencio lo que se escribió.
 *
 * Los tres pasos se montan con `v-if`, así que salir de "Configuración"
 * desmonta el formulario. El aviso de `FaseView` cubre irse de la página, no
 * moverse dentro de ella, y hasta el 2026-09-21 lo escrito se perdía sin decir
 * nada. Lo que se prueba acá son las tres ramas de esa decisión.
 */
const requireConfirm = vi.fn<(opciones: Record<string, unknown>) => void>()
vi.mock('primevue/useconfirm', () => ({ useConfirm: () => ({ require: requireConfirm }) }))

const hayCambios = vi.fn<() => boolean>(() => false)
vi.mock('@/composables/useCambiosSinGuardar', () => ({
  usarRegistroFormularios: () => ({
    hayCambios,
    registrar: () => () => {},
    guardarPendientes: vi.fn<() => Promise<'sin-cambios'>>(),
  }),
  useCambiosSinGuardar: () => ({ hayCambios: ref(false), marcarGuardado: vi.fn<() => void>() }),
}))

vi.mock('@/composables/useMuestreo', () => ({
  useConfiguracionMuestreo: () => ({ data: ref(null), isPending: ref(false), isError: ref(false) }),
}))

// Los tres pasos se reemplazan por marcadores: acá se prueba el panel, no su contenido.
vi.mock('@/components/fase/MuestreoPoblacion.vue', () => ({
  default: { name: 'MuestreoPoblacion', template: '<div data-test="paso-poblacion" />' },
}))
vi.mock('@/components/fase/MuestreoConfiguracion.vue', () => ({
  default: { name: 'MuestreoConfiguracion', template: '<div data-test="paso-configuracion" />' },
}))
vi.mock('@/components/fase/MuestreoResultado.vue', () => ({
  default: { name: 'MuestreoResultado', template: '<div data-test="paso-resultado" />' },
}))

const MuestreoPanel = (await import('@/components/fase/MuestreoPanel.vue')).default

function montar() {
  return mount(MuestreoPanel, { props: { faseId: 1 } })
}

/** Mueve el stepper como lo haría un clic, a través del v-model que el panel controla. */
async function pedirPaso(w: ReturnType<typeof montar>, destino: number) {
  w.findComponent({ name: 'Steps' }).vm.$emit('update:activeStep', destino)
  await nextTick()
  await nextTick()
}

beforeEach(() => {
  hayCambios.mockReturnValue(false)
  requireConfirm.mockReset()
})

describe('MuestreoPanel · cambiar de paso', () => {
  it('sin cambios pendientes cambia de paso sin preguntar nada', async () => {
    const w = montar()
    await pedirPaso(w, 1)

    expect(requireConfirm).not.toHaveBeenCalled()
    expect(w.find('[data-test="paso-configuracion"]').exists()).toBe(true)
  })

  /** El caso que se perdía en silencio. */
  it('con cambios pendientes pregunta antes de cambiar', async () => {
    hayCambios.mockReturnValue(true)
    const w = montar()
    await pedirPaso(w, 1)

    expect(requireConfirm).toHaveBeenCalledTimes(1)
    // Mientras no se responda, no se movió de donde estaba.
    expect(w.find('[data-test="paso-poblacion"]').exists()).toBe(true)
  })

  it('si se confirma, cambia de paso', async () => {
    hayCambios.mockReturnValue(true)
    const w = montar()
    await pedirPaso(w, 1)
    ;(requireConfirm.mock.calls[0]![0].accept as () => void)()
    // Dos vueltas: una para que se resuelva la promesa del aviso, otra para el DOM.
    await Promise.resolve()
    await nextTick()

    expect(w.find('[data-test="paso-configuracion"]').exists()).toBe(true)
  })

  it('si se cancela, se queda donde estaba', async () => {
    hayCambios.mockReturnValue(true)
    const w = montar()
    await pedirPaso(w, 1)
    ;(requireConfirm.mock.calls[0]![0].reject as () => void)()
    await nextTick()

    expect(w.find('[data-test="paso-poblacion"]').exists()).toBe(true)
  })

  /** Cerrar con Escape cuenta como quedarse — misma convención que el aviso de FaseView. */
  it('cerrar el aviso con Escape cuenta como quedarse', async () => {
    hayCambios.mockReturnValue(true)
    const w = montar()
    await pedirPaso(w, 1)
    ;(requireConfirm.mock.calls[0]![0].onHide as () => void)()
    await nextTick()

    expect(w.find('[data-test="paso-poblacion"]').exists()).toBe(true)
  })
})
