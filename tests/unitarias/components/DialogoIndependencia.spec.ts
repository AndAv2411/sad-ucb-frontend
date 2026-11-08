import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { ref } from 'vue'
import { flushPromises, mount, type VueWrapper } from '@vue/test-utils'

/**
 * La declaración de independencia (V71): sin situaciones, manda `situacion` en null; con una, el texto es obligatorio
 * y va sin espacios de más; si ya había una, el diálogo la trae.
 */
const declarar = vi.fn<(body: unknown) => Promise<unknown>>()
vi.mock('@/composables/useProyectos', () => ({
  useDeclararIndependencia: () => ({ mutateAsync: declarar, isPending: ref(false) }),
}))
vi.mock('@/lib/errores', () => ({ mensajeError: () => 'error' }))
vi.mock('@/lib/toast', () => ({ toastExito: vi.fn<() => void>() }))

const DialogoIndependencia = (await import('@/components/proyecto/DialogoIndependencia.vue')).default

let w: VueWrapper | null = null
async function abrir(props: Record<string, unknown> = {}) {
  w = mount(DialogoIndependencia, {
    props: { proyectoId: 7, razonSocial: 'Comercial Andina S.R.L.', visible: false, ...props },
    attachTo: document.body,
  })
  await w.setProps({ visible: true })
  await flushPromises()
}
const confirmar = async () => {
  document.body.querySelector<HTMLButtonElement>('[data-testid="confirmar-independencia"]')!.click()
  await flushPromises()
}

beforeEach(() => declarar.mockReset().mockResolvedValue({}))
afterEach(() => {
  w?.unmount()
  w = null
})

describe('DialogoIndependencia', () => {
  it('nombra a la entidad y, sin situaciones, manda la situación en null', async () => {
    await abrir()
    expect(document.body.textContent).toContain('Comercial Andina S.R.L.')
    await confirmar()
    expect(declarar).toHaveBeenCalledWith({ conSituacion: false, situacion: null })
  })

  it('con una situación, el texto es obligatorio y va sin espacios de más', async () => {
    await abrir()
    document.body.querySelector<HTMLInputElement>('#independencia-si')!.click()
    await flushPromises()
    await confirmar()
    expect(declarar).not.toHaveBeenCalled()
    expect(document.body.querySelector('[data-testid="error-independencia"]')).not.toBeNull()

    const texto = document.body.querySelector<HTMLTextAreaElement>('#independencia-situacion')!
    texto.value = '  Mi hermano es contador de la entidad  '
    texto.dispatchEvent(new Event('input'))
    await confirmar()
    expect(declarar).toHaveBeenCalledWith({ conSituacion: true, situacion: 'Mi hermano es contador de la entidad' })
  })

  it('si ya había declarado una situación, la trae para cambiarla', async () => {
    await abrir({
      actual: {
        usuarioId: 1,
        nombre: 'Ana',
        email: 'ana@ucb.edu.bo',
        rol: 'SENIOR',
        independenciaDeclaradaEn: '2026-11-07T10:00:00Z',
        independenciaConSituacion: true,
        independenciaSituacion: 'Trabajé ahí en 2024',
      },
    })
    expect(document.body.querySelector<HTMLTextAreaElement>('#independencia-situacion')!.value).toBe('Trabajé ahí en 2024')
  })
})
