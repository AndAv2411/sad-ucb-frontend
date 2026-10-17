import { beforeEach, describe, expect, it, vi } from 'vitest'
import { flushPromises, mount } from '@vue/test-utils'
import { AxiosError, AxiosHeaders } from 'axios'
import type { GoogleId } from '@/lib/google'
import type { DefinirPasswordRequest } from '@/api/auth'

/**
 * Definir una contraseña en una cuenta que solo entra con Google (2026-09-30). El botón de Google hace de "Guardar":
 * la contraseña se manda junto con la confirmación de Google, nunca sola.
 */
let habilitado = true
let entregarCredencial: ((credencial: string) => void) | null = null

vi.mock('@/lib/google', () => ({
  googleHabilitado: () => habilitado,
  prepararGoogle: async (manejador: (c: string) => void) => {
    entregarCredencial = manejador
    return { initialize: vi.fn<GoogleId['initialize']>(), renderButton: vi.fn<GoogleId['renderButton']>(), disableAutoSelect: vi.fn<() => void>() }
  },
  soltarGoogle: vi.fn<() => void>(),
}))

const definirPassword = vi.fn<(b: DefinirPasswordRequest) => Promise<void>>()
vi.mock('@/api/auth', () => ({ definirPassword: (b: DefinirPasswordRequest) => definirPassword(b) }))

const refrescarPerfil = vi.fn<() => Promise<void>>()
vi.mock('@/stores/auth', () => ({ useAuthStore: () => ({ refrescarPerfil }) }))
vi.mock('@/lib/toast', () => ({ toastExito: vi.fn<() => void>() }))

const DefinirPasswordGoogle = (await import('@/components/perfil/DefinirPasswordGoogle.vue')).default

type Vm = { form: { passwordNueva: string; confirmarPassword: string } }

async function montar(passwordNueva = '', confirmarPassword = '') {
  const w = mount(DefinirPasswordGoogle)
  await flushPromises()
  const vm = w.vm as unknown as Vm
  vm.form.passwordNueva = passwordNueva
  vm.form.confirmarPassword = confirmarPassword
  return w
}

async function confirmarConGoogle(credencial = 'id-token') {
  entregarCredencial!(credencial)
  await flushPromises()
}

beforeEach(() => {
  habilitado = true
  entregarCredencial = null
  definirPassword.mockResolvedValue()
  refrescarPerfil.mockResolvedValue()
})

describe('DefinirPasswordGoogle', () => {
  it('manda la contraseña con la confirmación de Google y actualiza el perfil', async () => {
    await montar('nueva12345', 'nueva12345')

    await confirmarConGoogle('id-token')

    expect(definirPassword).toHaveBeenCalledWith({ credential: 'id-token', passwordNueva: 'nueva12345' })
    expect(refrescarPerfil).toHaveBeenCalled()
  })

  it('valida antes de mandar: confirmar con Google no salta la política ni la repetición', async () => {
    const w = await montar('nueva12345', 'otra12345')

    await confirmarConGoogle()

    expect(definirPassword).not.toHaveBeenCalled()
    expect(w.text()).toContain('Las contraseñas no coinciden')
  })

  it('un rechazo (otra cuenta de Google, confirmación vieja) se muestra y no toca el perfil', async () => {
    const error = new AxiosError('fallo', '401')
    error.response = {
      status: 401,
      data: { status: 401, title: 'Credencial de Google inválida', detail: 'Esa no es la cuenta de Google vinculada.' },
      statusText: '',
      headers: {},
      config: { headers: new AxiosHeaders() },
    }
    definirPassword.mockRejectedValue(error)
    const w = await montar('nueva12345', 'nueva12345')

    await confirmarConGoogle()

    expect(w.text()).toContain('Esa no es la cuenta de Google vinculada.')
    expect(refrescarPerfil).not.toHaveBeenCalled()
  })

  it('sin Google habilitado lo explica en vez de mostrar un formulario que no puede guardarse', async () => {
    habilitado = false
    const w = await montar()

    expect(w.find('#passwordDefinir').exists()).toBe(false)
    expect(w.text()).toContain('pídele a un administrador')
  })
})
