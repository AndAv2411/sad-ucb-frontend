import { describe, expect, it } from 'vitest'
import { mount } from '@vue/test-utils'
import FormInvitacion from '@/components/proyecto/FormInvitacion.vue'

/**
 * Formulario de invitación (correo + rol).
 *
 * No llama a la API: emite los datos y el contenedor decide qué hacer con
 * ellos. Es a propósito, porque el mismo formulario sirve en dos situaciones
 * distintas — al crear un proyecto las invitaciones se acumulan en memoria
 * (todavía no existe el `proyectoId`), y en un proyecto ya creado se mandan de
 * a una.
 *
 * De ahí que casi todos los tests miren `emitted('invitar')`: eso es todo lo
 * que el componente promete hacer.
 */
function montar() {
  return mount(FormInvitacion, { props: {} })
}

describe('FormInvitacion', () => {
  /**
   * Con datos inválidos no debe emitir NADA. Si emitiera igual, el contenedor
   * mandaría una request condenada al 400 (o peor, agregaría una fila inválida
   * a la lista de invitaciones pendientes).
   */
  it('no emite nada si falta el rol', async () => {
    const w = montar()
    await w.find('input[type="email"]').setValue('ana@ucb.edu.bo')
    await w.find('form').trigger('submit')

    expect(w.emitted('invitar')).toBeUndefined()
    expect(w.text()).toContain('rol')
  })

  it('no emite nada si el correo es inválido', async () => {
    const w = montar()
    await w.find('input[type="email"]').setValue('no-es-correo')
    await w.find('form').trigger('submit')

    expect(w.emitted('invitar')).toBeUndefined()
    expect(w.text()).toContain('Correo inválido')
  })

  /**
   * El camino feliz. Notar el correo con espacios de sobra a los lados: se
   * comprueba que lo emitido venga ya recortado, porque un espacio invisible al
   * final haría que el backend no encuentre la cuenta y devuelva un 404
   * imposible de entender para el usuario.
   */
  it('emite email y rol cuando ambos son válidos', async () => {
    const w = montar()
    await w.find('input[type="email"]').setValue('  ana@ucb.edu.bo  ')
    // El Select de PrimeVue no es un <select> nativo: se lo mueve por su v-model.
    await w.findComponent({ name: 'Select' }).setValue('SENIOR')
    await w.find('form').trigger('submit')

    expect(w.emitted('invitar')?.[0]).toEqual([{ email: 'ana@ucb.edu.bo', rol: 'SENIOR' }])
  })

  /**
   * `limpiar()` la llama el contenedor tras un alta exitosa. Es lo que permite
   * invitar a varias personas seguidas sin borrar los campos a mano; si no
   * funciona, la segunda invitación arrastra el correo de la primera.
   */
  it('limpiar() deja el formulario en blanco para la siguiente invitación', async () => {
    const w = montar()
    await w.find('input[type="email"]').setValue('ana@ucb.edu.bo')
    w.vm.limpiar()
    await w.vm.$nextTick()

    expect((w.find('input[type="email"]').element as HTMLInputElement).value).toBe('')
  })

  /**
   * Revisión del 2026-11-29: en un proyecto con dirección, un rol de dirección solo lo da la dirección (el backend
   * responde 403 «Rol de dirección»). Las opciones siguen visibles, deshabilitadas y con su motivo, como en el cambio
   * de rol: esconderlas dejaría a la persona preguntándose si existen.
   */
  it('con soloOperativos, los roles de dirección quedan deshabilitados con su motivo', () => {
    const w = mount(FormInvitacion, { props: { soloOperativos: true } })
    const opciones = w.findComponent({ name: 'Select' }).props('options') as {
      valor: string
      deshabilitado: boolean
      motivo: string | null
    }[]

    expect(opciones.filter((o) => o.deshabilitado).map((o) => o.valor)).toEqual(['SOCIO', 'GERENTE', 'SUPERVISOR'])
    expect(opciones.find((o) => o.valor === 'SOCIO')?.motivo).toContain('dirección')
    expect(opciones.filter((o) => !o.deshabilitado).map((o) => o.valor)).toEqual(['SENIOR', 'JUNIOR'])
    expect(w.findComponent({ name: 'Select' }).props('optionDisabled')).toBe('deshabilitado')
  })

  it('sin soloOperativos, todos los roles se pueden elegir', () => {
    const opciones = montar().findComponent({ name: 'Select' }).props('options') as { deshabilitado: boolean }[]
    expect(opciones.every((o) => !o.deshabilitado)).toBe(true)
  })

  it('con soloOperativos, un rol de dirección no se emite aunque llegue al modelo', async () => {
    const w = mount(FormInvitacion, { props: { soloOperativos: true } })
    await w.find('input[type="email"]').setValue('ana@ucb.edu.bo')
    await w.findComponent({ name: 'Select' }).setValue('SOCIO')
    await w.find('form').trigger('submit')

    expect(w.emitted('invitar')).toBeUndefined()
  })
})
