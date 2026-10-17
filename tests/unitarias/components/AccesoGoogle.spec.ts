import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { flushPromises, mount, type VueWrapper } from '@vue/test-utils'
import { nextTick } from 'vue'
import { AxiosError, AxiosHeaders } from 'axios'
import type { GoogleId } from '@/lib/google'
import type { ResultadoGoogle } from '@/stores/auth'

/**
 * "Continuar con Google" en el login y el registro (2026-09-30).
 *
 * Lo que se fija: con cuenta se entra y se va a donde se iba; **sin cuenta no se crea nada sin preguntar**, y la
 * pregunta muestra el correo con el que va a quedar (es lo que evita la cuenta vacía por entrar con el Gmail
 * equivocado); cancelar no crea nada. Google se reemplaza por un falso que entrega la credencial a mano.
 *
 * El diálogo se busca en `document.body`: PrimeVue lo dibuja en un teleport.
 */
let habilitado = true
let entregarCredencial: ((credencial: string) => void) | null = null
const renderButton = vi.fn<GoogleId['renderButton']>()

vi.mock('@/lib/google', () => ({
  googleHabilitado: () => habilitado,
  prepararGoogle: async (manejador: (c: string) => void) => {
    entregarCredencial = manejador
    return { initialize: vi.fn<GoogleId['initialize']>(), renderButton, disableAutoSelect: vi.fn<() => void>() }
  },
  soltarGoogle: vi.fn<() => void>(),
}))

const loginConGoogle = vi.fn<(c: string) => Promise<ResultadoGoogle>>()
const registrarConGoogle = vi.fn<(c: string, n: string) => Promise<void>>()
vi.mock('@/stores/auth', () => ({ useAuthStore: () => ({ loginConGoogle, registrarConGoogle }) }))

const push = vi.fn<(destino: string) => void>()
vi.mock('vue-router', () => ({
  useRoute: () => ({ query: { redirect: '/proyectos/5' } }),
  useRouter: () => ({ push }),
}))

const toastExito = vi.fn<(mensaje: string, titulo?: string) => void>()
vi.mock('@/lib/toast', () => ({ toastExito: (m: string, t?: string) => toastExito(m, t) }))

const AccesoGoogle = (await import('@/components/auth/AccesoGoogle.vue')).default

let montado: VueWrapper | null = null

async function montar() {
  montado = mount(AccesoGoogle, { props: { texto: 'signin_with' }, attachTo: document.body })
  await flushPromises()
  return montado
}

async function conCredencial(credencial = 'id-token') {
  entregarCredencial!(credencial)
  await flushPromises()
  await nextTick()
}

function enElCuerpo(testid: string): HTMLElement | null {
  return document.body.querySelector<HTMLElement>(`[data-testid="${testid}"]`)
}

const SIN_CUENTA: ResultadoGoogle = {
  estado: 'sin-cuenta',
  pendiente: { credential: 'id-token', email: 'ana.perez@gmail.com', nombre: 'Ana Pérez' },
}

beforeEach(() => {
  habilitado = true
  entregarCredencial = null
})

afterEach(() => {
  montado?.unmount()
  montado = null
})

describe('AccesoGoogle', () => {
  it('sin Client ID no muestra nada: se entra solo con contraseña', async () => {
    habilitado = false
    const w = await montar()
    expect(w.find('[data-testid="acceso-google"]').exists()).toBe(false)
    expect(renderButton).not.toHaveBeenCalled()
  })

  it('dibuja el botón oficial de Google, en español', async () => {
    await montar()
    expect(renderButton).toHaveBeenCalledTimes(1)
    expect(renderButton.mock.calls[0]![1]).toMatchObject({ text: 'signin_with', locale: 'es', size: 'large' })
  })

  it('con cuenta, entra y va a donde se iba', async () => {
    loginConGoogle.mockResolvedValue({ estado: 'dentro' })
    await montar()

    await conCredencial('id-token')

    expect(loginConGoogle).toHaveBeenCalledWith('id-token')
    expect(push).toHaveBeenCalledWith('/proyectos/5')
    expect(enElCuerpo('correo-google')).toBeNull()
  })

  it('sin cuenta, pregunta mostrando el correo, y crea la cuenta con el nombre confirmado', async () => {
    loginConGoogle.mockResolvedValue(SIN_CUENTA)
    registrarConGoogle.mockResolvedValue()
    await montar()

    await conCredencial()

    expect(push).not.toHaveBeenCalled()
    expect(enElCuerpo('correo-google')?.textContent).toBe('ana.perez@gmail.com')
    const nombre = document.body.querySelector<HTMLInputElement>('#nombreCuentaGoogle')!
    expect(nombre.value).toBe('Ana Pérez')

    nombre.value = '  Ana María Pérez  '
    nombre.dispatchEvent(new Event('input'))
    await nextTick()
    enElCuerpo('crear-cuenta-google')!.click()
    await flushPromises()

    expect(registrarConGoogle).toHaveBeenCalledWith('id-token', 'Ana María Pérez')
    expect(toastExito).toHaveBeenCalled()
    expect(push).toHaveBeenCalledWith('/proyectos/5')
  })

  it('"Usar otra cuenta de Google" cierra sin crear nada', async () => {
    loginConGoogle.mockResolvedValue(SIN_CUENTA)
    await montar()
    await conCredencial()

    enElCuerpo('otra-cuenta-google')!.click()
    await flushPromises()

    expect(registrarConGoogle).not.toHaveBeenCalled()
    expect(push).not.toHaveBeenCalled()
    expect(enElCuerpo('correo-google')).toBeNull()
  })

  it('sin nombre no deja crear la cuenta', async () => {
    loginConGoogle.mockResolvedValue(SIN_CUENTA)
    await montar()
    await conCredencial()

    const nombre = document.body.querySelector<HTMLInputElement>('#nombreCuentaGoogle')!
    nombre.value = '   '
    nombre.dispatchEvent(new Event('input'))
    await nextTick()

    expect(enElCuerpo('crear-cuenta-google')!.hasAttribute('disabled')).toBe(true)
  })

  it('un rechazo del servidor se muestra tal cual', async () => {
    const error = new AxiosError('fallo', '409')
    error.response = {
      status: 409,
      data: { status: 409, title: 'Cuenta existente', detail: 'Ya hay una cuenta con ana@hotmail.com.' },
      statusText: '',
      headers: {},
      config: { headers: new AxiosHeaders() },
    }
    loginConGoogle.mockRejectedValue(error)
    const w = await montar()

    await conCredencial()

    expect(w.find('[data-testid="error-google"]').text()).toContain('Ya hay una cuenta con ana@hotmail.com.')
    expect(push).not.toHaveBeenCalled()
  })
})
