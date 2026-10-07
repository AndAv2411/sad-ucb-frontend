import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { ref } from 'vue'
import { flushPromises, mount, type VueWrapper } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import type { Nota } from '@/api/notas'

/**
 * Las notas de una sub-fase (B5, V49): lo que se fija es lo que la pantalla promete —cuántas tienes pendientes, quién
 * le escribió a quién, que solo quien la recibe la marca y solo quien la escribe la edita o la borra—.
 */
const notas = ref<Nota[]>([])
const crear = vi.fn<(body: unknown) => Promise<unknown>>()
const marcar = vi.fn<(v: { id: number; lista: boolean }) => Promise<unknown>>()
const editar = vi.fn<(v: unknown) => Promise<unknown>>()
const invalidar = vi.fn<(filtro: unknown) => Promise<void>>()
const advertir = vi.fn<(detalle: string, titulo?: string) => void>()
const mutacion = (fn: (v: never) => Promise<unknown>) => ({ mutateAsync: fn, isPending: ref(false), variables: ref(undefined) })
vi.mock('@/composables/useNotas', () => ({
  useNotasDeFase: () => ({ data: notas, isError: ref(false), isSuccess: ref(true) }),
  useCrearNota: () => mutacion(crear as never),
  useEditarNota: () => mutacion(editar as never),
  CLAVE_NOTAS: ['notas'],
  useBorrarNota: () => mutacion(vi.fn<() => Promise<unknown>>() as never),
  useMarcarNotaLista: () => mutacion(marcar as never),
}))
vi.mock('@/composables/useProyectos', () => ({
  useMiembros: () => ({
    data: ref([
      { usuarioId: 1, nombre: 'Ana Quispe', email: 'a@ucb.edu.bo', rol: 'SENIOR' },
      { usuarioId: 2, nombre: 'Bruno Gerente', email: 'b@ucb.edu.bo', rol: 'GERENTE' },
    ]),
  }),
}))
vi.mock('@/lib/toast', () => ({ toastExito: vi.fn<() => void>(), toastAdvertencia: (d: string, t?: string) => advertir(d, t) }))
vi.mock('@tanstack/vue-query', async (original) => ({
  ...(await original<typeof import('@tanstack/vue-query')>()),
  useQueryClient: () => ({ invalidateQueries: (f: unknown) => invalidar(f) }),
}))

const { useAuthStore } = await import('@/stores/auth')
const NotasSubfase = (await import('@/components/fase/NotasSubfase.vue')).default

let siguiente = 1
const nota = (extra: Partial<Nota> = {}): Nota => ({
  id: siguiente++,
  faseId: 5,
  autorId: 2,
  autorNombre: 'Bruno Gerente',
  destinatarioId: 1,
  destinatarioNombre: 'Ana Quispe',
  texto: 'Revisa la materialidad',
  fechaLimite: null,
  lista: false,
  listaEn: null,
  creadaEn: '2026-10-06T10:00:00Z',
  version: 'v1',
  escritaPorMi: false,
  paraMi: true,
  proyectoId: null,
  proyectoNombre: null,
  faseCodigo: null,
  faseNombre: null,
  ...extra,
})

let w: VueWrapper | null = null
async function montarYAbrir() {
  w = mount(NotasSubfase, { props: { faseId: 5, faseCodigo: '4.1', proyectoId: 7 }, attachTo: document.body })
  await w.find('[data-testid="abrir-notas"]').trigger('click')
  await flushPromises()
  return w
}
const enDialogo = (sel: string) => document.body.querySelector<HTMLElement>(sel)

beforeEach(() => {
  setActivePinia(createPinia())
  useAuthStore().usuario = {
    id: 1,
    nombre: 'Ana Quispe',
    email: 'a@ucb.edu.bo',
    rolSistema: 'USUARIO',
    activo: true,
    passwordTemporal: false,
    tienePassword: true,
    vinculadoConGoogle: false,
  }
  notas.value = []
  crear.mockReset().mockResolvedValue({})
  editar.mockReset().mockResolvedValue({})
  invalidar.mockReset().mockResolvedValue()
  advertir.mockReset()
  marcar.mockReset().mockResolvedValue({})
})
afterEach(() => {
  w?.unmount()
  w = null
})

describe('NotasSubfase', () => {
  it('el botón dice cuántas tienes pendientes, sin contar las que mandaste ni las listas', async () => {
    notas.value = [nota(), nota({ lista: true }), nota({ escritaPorMi: true, paraMi: false })]
    w = mount(NotasSubfase, { props: { faseId: 5, faseCodigo: '4.1', proyectoId: 7 } })
    expect(w.find('[data-testid="abrir-notas"]').attributes('aria-label')).toBe('Notas para ti: 1 pendiente en la sub-fase')
  })

  it('separa pendientes y listas, y dice quién le escribió a quién', async () => {
    notas.value = [
      nota({ id: 10 }),
      nota({ id: 11, escritaPorMi: true, paraMi: false, destinatarioNombre: 'Bruno Gerente' }),
      nota({ id: 12, lista: true }),
    ]
    await montarYAbrir()
    expect(enDialogo('#notas-abiertas')?.textContent).toContain('Pendientes (2)')
    expect(enDialogo('#notas-listas')?.textContent).toContain('Listas (1)')
    expect(enDialogo('[data-testid="nota-10"]')?.textContent).toContain('De Bruno Gerente, para ti')
    expect(enDialogo('[data-testid="nota-11"]')?.textContent).toContain('De ti, para Bruno Gerente')
  })

  it('solo quien la recibe la marca como lista; solo quien la escribe la edita o la borra', async () => {
    notas.value = [nota({ id: 20 }), nota({ id: 21, escritaPorMi: true, paraMi: false })]
    await montarYAbrir()
    const recibida = enDialogo('[data-testid="nota-20"]')!
    const escrita = enDialogo('[data-testid="nota-21"]')!
    expect(recibida.querySelector('[data-testid="marcar-lista"]')).not.toBeNull()
    expect(recibida.querySelector('[aria-label="Eliminar la nota"]')).toBeNull()
    expect(escrita.querySelector('[data-testid="marcar-lista"]')).toBeNull()
    expect(escrita.querySelector('[aria-label="Editar la nota"]')).not.toBeNull()

    recibida.querySelector<HTMLButtonElement>('[data-testid="marcar-lista"]')!.click()
    await flushPromises()
    expect(marcar).toHaveBeenCalledWith({ id: 20, lista: true })
  })

  it('una nota nueva va por defecto para uno mismo, sin fecha; sin texto no se manda', async () => {
    await montarYAbrir()
    enDialogo('[data-testid="agregar-nota"]')!.click()
    await flushPromises()
    expect(crear).not.toHaveBeenCalled()
    expect(enDialogo('[data-testid="form-nota"]')?.textContent).toContain('Escribe la nota.')

    const texto = enDialogo('#nota-texto') as HTMLTextAreaElement
    texto.value = '  Acordarme de la NIA 320  '
    texto.dispatchEvent(new Event('input'))
    enDialogo('[data-testid="agregar-nota"]')!.click()
    await flushPromises()
    expect(crear).toHaveBeenCalledWith({ destinatarioId: 1, texto: 'Acordarme de la NIA 320', fechaLimite: null })
  })

  /** Revisión de código, 2026-10-06: con la versión vieja, cada reintento volvía a dar 409. */
  it('un «Conflicto de edición» al guardar recarga las notas y cierra la edición', async () => {
    const { AxiosError } = await import('axios')
    editar.mockRejectedValueOnce(
      new AxiosError('409', 'ERR_BAD_REQUEST', undefined, undefined, {
        status: 409,
        data: { title: 'Conflicto de edición', detail: 'Otro usuario la modificó.' },
      } as never),
    )
    notas.value = [nota({ id: 30, escritaPorMi: true, paraMi: false })]
    await montarYAbrir()
    enDialogo('[data-testid="nota-30"] [aria-label="Editar la nota"]')!.click()
    await flushPromises()
    const guardar = [...enDialogo('[data-testid="nota-30"]')!.querySelectorAll('button')].find((b) => b.textContent?.includes('Guardar'))!
    guardar.click()
    await flushPromises()
    expect(invalidar).toHaveBeenCalledWith({ queryKey: ['notas'] })
    expect(advertir).toHaveBeenCalledWith(expect.stringContaining('se volvió a cargar'), 'Conflicto de edición')
    expect(enDialogo('#nota-editar-30')).toBeNull()
  })

  it('Escape en la edición la cancela sin cerrar la ventana de notas', async () => {
    notas.value = [nota({ id: 31, escritaPorMi: true, paraMi: false })]
    await montarYAbrir()
    enDialogo('[data-testid="nota-31"] [aria-label="Editar la nota"]')!.click()
    await flushPromises()
    enDialogo('#nota-editar-31')!.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', code: 'Escape', bubbles: true }))
    await flushPromises()
    expect(enDialogo('#nota-editar-31')).toBeNull()
    expect(enDialogo('[data-testid="form-nota"]')).not.toBeNull()
  })

  it('sin notas, lo dice', async () => {
    await montarYAbrir()
    expect(document.body.textContent).toContain('Todavía no hay notas')
  })
})
