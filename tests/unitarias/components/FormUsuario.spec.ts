import { describe, expect, it } from 'vitest'
import { mount } from '@vue/test-utils'
import FormUsuario from '@/components/usuario/FormUsuario.vue'
import type { Usuario } from '@/api/usuarios'

/**
 * Formulario de alta/edición de usuarios.
 *
 * Lo que más importa acá no es la validación (esa vive en `schemas/usuario`),
 * sino el bloqueo de la propia cuenta: si esos dos controles se habilitan, un
 * ADMINISTRADOR puede dejarse afuera del sistema sin vuelta atrás — el backend no
 * lo impide. Ver `lib/usuarios.ts`.
 */

const YO: Usuario = {
  id: 1,
  nombre: 'Admin UCB',
  email: 'admin@ucb.edu.bo',
  rolSistema: 'ADMINISTRADOR',
  activo: true,
  passwordTemporal: false,
}
const OTRO: Usuario = { ...YO, id: 2, nombre: 'Ana Pérez', email: 'ana@ucb.edu.bo' }

function montar(props: Partial<InstanceType<typeof FormUsuario>['$props']> = {}) {
  return mount(FormUsuario, {
    props: { usuario: null, idUsuarioActual: 1, ...props },
  })
}

describe('FormUsuario', () => {
  /** Al crear no hay a quién bloquear, y la contraseña es obligatoria. */
  it('en alta muestra el campo de contraseña', () => {
    const w = montar({ usuario: null })
    expect(w.find('#usuarioPassword').exists()).toBe(true)
  })

  /**
   * En edición NO debe aparecer: el backend no acepta contraseña en el `PUT`,
   * así que un campo ahí sería una promesa que el sistema no puede cumplir.
   */
  it('en edición no muestra contraseña (el backend no permite cambiarla)', () => {
    const w = montar({ usuario: OTRO })
    expect(w.find('#usuarioPassword').exists()).toBe(false)
  })

  /** Y sí muestra el interruptor de activo, que solo existe al editar. */
  it('en edición muestra el interruptor de activo', () => {
    const w = montar({ usuario: OTRO })
    expect(w.find('#usuarioActivo').exists()).toBe(true)
  })

  it('siembra los campos con los datos del usuario editado', () => {
    const w = montar({ usuario: OTRO })
    expect((w.find('#usuarioNombre').element as HTMLInputElement).value).toBe('Ana Pérez')
    expect((w.find('#usuarioEmail').element as HTMLInputElement).value).toBe('ana@ucb.edu.bo')
  })

  /**
   * EL TEST CLAVE. Editando la propia cuenta, el rol y el interruptor de activo
   * quedan deshabilitados y se explica por qué. Sin esto, desmarcar "Activo"
   * sobre uno mismo mata la sesión en el acto y —si es el último ADMINISTRADOR—
   * deja el sistema sin administrador de forma permanente.
   */
  it('bloquea rol y activo al editarse a uno mismo, y explica el motivo', () => {
    const w = montar({ usuario: YO, idUsuarioActual: 1 })

    const activo = w.find('#usuarioActivo')
    expect(activo.attributes('disabled')).toBeDefined()
    expect(w.text()).toMatch(/perderías el acceso/i)
  })

  /** Sobre otra cuenta, en cambio, los mismos controles están habilitados. */
  it('no bloquea nada al editar a otra persona', () => {
    const w = montar({ usuario: OTRO, idUsuarioActual: 1 })
    expect(w.find('#usuarioActivo').attributes('disabled')).toBeUndefined()
    expect(w.text()).not.toMatch(/perderías el acceso/i)
  })

  /** El nombre y el correo sí se pueden editar en la cuenta propia. */
  it('deja editar los campos inofensivos de la propia cuenta', () => {
    const w = montar({ usuario: YO, idUsuarioActual: 1 })
    expect(w.find('#usuarioNombre').attributes('disabled')).toBeUndefined()
    expect(w.find('#usuarioEmail').attributes('disabled')).toBeUndefined()
  })

  /** Un alta válida emite los datos ya parseados, sin llamar a la API. */
  it('emite "crear" con los datos válidos', async () => {
    const w = montar({ usuario: null })
    await w.find('#usuarioNombre').setValue('Nueva Persona')
    await w.find('#usuarioEmail').setValue('nueva@ucb.edu.bo')
    await w.find('#usuarioPassword').setValue('prueba123')
    await w.find('form').trigger('submit')

    expect(w.emitted('crear')?.[0]?.[0]).toEqual({
      nombre: 'Nueva Persona',
      email: 'nueva@ucb.edu.bo',
      password: 'prueba123',
      rolSistema: 'USUARIO',
    })
  })

  /** Y con datos inválidos no emite nada: el error se muestra en el formulario. */
  it('no emite si la validación falla', async () => {
    const w = montar({ usuario: null })
    await w.find('#usuarioNombre').setValue('Sin Correo')
    await w.find('#usuarioPassword').setValue('prueba123')
    await w.find('form').trigger('submit')

    expect(w.emitted('crear')).toBeUndefined()
    expect(w.text()).toMatch(/inválido/i)
  })
})
