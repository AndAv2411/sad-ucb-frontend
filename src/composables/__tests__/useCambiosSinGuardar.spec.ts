import { describe, expect, it, vi } from 'vitest'
import { mount } from '@vue/test-utils'
import { defineComponent, h, nextTick, reactive } from 'vue'
import {
  crearRegistroFormularios,
  proveerFormulariosDeFase,
  useCambiosSinGuardar,
  type RegistroFormularios,
} from '@/composables/useCambiosSinGuardar'

/**
 * Cambios sin guardar en los formularios de fase (pedido del usuario,
 * 2026-09-16): lo escrito se perdía si no se pulsaba "Guardar".
 */
describe('crearRegistroFormularios', () => {
  it('sin cambios no guarda nada', async () => {
    const registro = crearRegistroFormularios()
    const guardar = vi.fn<() => Promise<boolean>>(async () => true)
    registro.registrar({ hayCambios: () => false, guardar })

    expect(registro.hayCambios()).toBe(false)
    expect(await registro.guardarPendientes()).toBe('sin-cambios')
    expect(guardar).not.toHaveBeenCalled()
  })

  it('guarda solo los formularios con cambios', async () => {
    const registro = crearRegistroFormularios()
    const conCambios = vi.fn<() => Promise<boolean>>(async () => true)
    const sinCambios = vi.fn<() => Promise<boolean>>(async () => true)
    registro.registrar({ hayCambios: () => true, guardar: conCambios })
    registro.registrar({ hayCambios: () => false, guardar: sinCambios })

    expect(await registro.guardarPendientes()).toBe('guardado')
    expect(conCambios).toHaveBeenCalledOnce()
    expect(sinCambios).not.toHaveBeenCalled()
  })

  /** Si un guardado falla no hay que preparar: la fase iría a revisión con datos viejos. */
  it('informa el fallo si un guardado no se pudo hacer', async () => {
    const registro = crearRegistroFormularios()
    registro.registrar({ hayCambios: () => true, guardar: async () => false })
    expect(await registro.guardarPendientes()).toBe('fallo')
  })

  it('un formulario desmontado deja de contar', () => {
    const registro = crearRegistroFormularios()
    const quitar = registro.registrar({ hayCambios: () => true, guardar: async () => true })
    quitar()
    expect(registro.hayCambios()).toBe(false)
  })
})

describe('useCambiosSinGuardar', () => {
  function montar() {
    let registro!: RegistroFormularios
    let api!: ReturnType<typeof useCambiosSinGuardar>
    const form = reactive({ texto: '', filas: [] as string[] })

    const Formulario = defineComponent({
      setup() {
        api = useCambiosSinGuardar(form, async () => true)
        return () => h('div')
      },
    })
    const Pagina = defineComponent({
      setup() {
        registro = proveerFormulariosDeFase()
        return () => h(Formulario)
      },
    })
    const w = mount(Pagina)
    return { w, form, registro: () => registro, api: () => api }
  }

  it('detecta un cambio y lo olvida al marcar guardado', async () => {
    const { form, registro, api } = montar()
    expect(registro().hayCambios()).toBe(false)

    form.texto = 'Comercio'
    await nextTick()
    expect(registro().hayCambios()).toBe(true)

    api().marcarGuardado()
    expect(registro().hayCambios()).toBe(false)
  })

  it('escribir algo y borrarlo no cuenta como cambio', async () => {
    const { form, registro } = montar()
    form.texto = 'x'
    form.texto = ''
    await nextTick()
    expect(registro().hayCambios()).toBe(false)
  })

  it('agregar una fila vacía sí cuenta', async () => {
    const { form, registro } = montar()
    form.filas.push('')
    await nextTick()
    expect(registro().hayCambios()).toBe(true)
  })

  it('al desmontar el formulario se quita del registro', async () => {
    const { w, form, registro } = montar()
    form.texto = 'sin guardar'
    const r = registro()
    w.unmount()
    expect(r.hayCambios()).toBe(false)
  })
})
