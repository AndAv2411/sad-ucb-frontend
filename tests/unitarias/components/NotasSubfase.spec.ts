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
const devolver = vi.fn<(v: unknown) => Promise<unknown>>()
const reasignar = vi.fn<(v: unknown) => Promise<unknown>>()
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
  useDevolverNota: () => mutacion(devolver as never),
  useReasignarNota: () => mutacion(reasignar as never),
}))
vi.mock('@/composables/useProyectos', () => ({
  useMiembros: () => ({
    data: ref([
      { usuarioId: 1, nombre: 'Ana Quispe', email: 'a@ucb.edu.bo', rol: 'SENIOR' },
      { usuarioId: 2, nombre: 'Bruno Gerente', email: 'b@ucb.edu.bo', rol: 'GERENTE' },
      { usuarioId: 3, nombre: 'Carla Socia', email: 'c@ucb.edu.bo', rol: 'SOCIO' },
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
  historial: [],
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
  devolver.mockReset().mockResolvedValue({})
  reasignar.mockReset().mockResolvedValue({})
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

  /** De hoy en adelante (2026-10-13): el calendario no ofrece días pasados, y una nota vencida se edita sin perder su fecha. */
  it('el calendario empieza hoy; una nota vencida se guarda conservando su fecha', async () => {
    const DatePicker = (await import('primevue/datepicker')).default
    const { hoy } = await import('@/lib/fecha')
    notas.value = [nota({ id: 40, escritaPorMi: true, paraMi: false, fechaLimite: '2026-01-15' })]
    await montarYAbrir()
    const minimo = w!.findAllComponents(DatePicker)[0]!.props('minDate') as Date
    expect(minimo.getTime()).toBe(hoy().getTime())

    enDialogo('[data-testid="nota-40"] [aria-label="Editar la nota"]')!.click()
    await flushPromises()
    const guardar = [...enDialogo('[data-testid="nota-40"]')!.querySelectorAll('button')].find((b) => b.textContent?.includes('Guardar'))!
    guardar.click()
    await flushPromises()
    expect(enDialogo('[data-testid="error-edicion"]')).toBeNull()
    expect(editar).toHaveBeenCalledWith(expect.objectContaining({ id: 40, fechaLimite: '2026-01-15' }))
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

  /** V51: solo quien la escribió, y «Devolver» solo si se la marcaron como lista. */
  it('quien la escribió devuelve una tarea lista, con motivo obligatorio', async () => {
    notas.value = [
      nota({ id: 40, escritaPorMi: true, paraMi: false, destinatarioId: 2, destinatarioNombre: 'Bruno Gerente', lista: true, version: 'v7' }),
      nota({ id: 41, lista: true }),
      nota({ id: 42, escritaPorMi: true, paraMi: true, lista: true }),
    ]
    await montarYAbrir()
    expect(enDialogo('[data-testid="nota-41"] [data-testid="devolver"]')).toBeNull()
    expect(enDialogo('[data-testid="nota-42"] [data-testid="devolver"]')).toBeNull()

    enDialogo('[data-testid="nota-40"] [data-testid="devolver"]')!.click()
    await flushPromises()
    enDialogo('[data-testid="confirmar-cambio"]')!.click()
    await flushPromises()
    expect(devolver).not.toHaveBeenCalled()
    expect(enDialogo('[data-testid="form-devolver"]')?.textContent).toContain('Escribe por qué la devuelves.')

    const motivo = enDialogo('#nota-motivo-40') as HTMLTextAreaElement
    motivo.value = ' Falta la circular de la ASFI '
    motivo.dispatchEvent(new Event('input'))
    enDialogo('[data-testid="confirmar-cambio"]')!.click()
    await flushPromises()
    expect(devolver).toHaveBeenCalledWith({ id: 40, motivo: 'Falta la circular de la ASFI', destinatarioId: 2, version: 'v7' })
    expect(enDialogo('[data-testid="form-devolver"]')).toBeNull()
  })

  it('reasignar no ofrece a quien ya la tiene, y sin elegir a nadie no se manda', async () => {
    notas.value = [nota({ id: 50, escritaPorMi: true, paraMi: false, destinatarioId: 2, destinatarioNombre: 'Bruno Gerente' })]
    await montarYAbrir()
    expect(enDialogo('[data-testid="nota-50"] [data-testid="devolver"]')).toBeNull()
    enDialogo('[data-testid="nota-50"] [data-testid="reasignar"]')!.click()
    await flushPromises()
    enDialogo('[data-testid="confirmar-cambio"]')!.click()
    await flushPromises()
    expect(reasignar).not.toHaveBeenCalled()
    expect(enDialogo('[data-testid="form-reasignar"]')?.textContent).toContain('Elige a quién se la pasas.')

    const select = w!.findAllComponents({ name: 'Select' }).find((c) => c.props('inputId') === 'nota-cambio-para-50')!
    expect((select.props('options') as { id: number }[]).map((o) => o.id)).toEqual([1, 3])
    select.vm.$emit('update:modelValue', 3)
    await flushPromises()
    enDialogo('[data-testid="confirmar-cambio"]')!.click()
    await flushPromises()
    expect(reasignar).toHaveBeenCalledWith({ id: 50, destinatarioId: 3, motivo: null, version: 'v1' })
  })

  it('la devolución vigente va resaltada con su motivo, y las vueltas anteriores en el historial', async () => {
    notas.value = [
      nota({
        id: 60,
        historial: [
          { tipo: 'REASIGNADA', motivo: null, deNombre: 'Carla Socia', aNombre: 'Ana Quispe', actorNombre: 'Bruno Gerente', creadoEn: '2026-10-05T16:00:00Z' },
          { tipo: 'DEVUELTA', motivo: 'Falta la ASFI', deNombre: 'Ana Quispe', aNombre: 'Ana Quispe', actorNombre: 'Bruno Gerente', creadoEn: '2026-10-06T16:00:00Z' },
        ],
      }),
    ]
    await montarYAbrir()
    const vigente = enDialogo('[data-testid="nota-60"] [data-testid="devolucion-vigente"]')!
    expect(vigente.textContent).toContain('Devuelta por Bruno Gerente el 06/10/2026')
    expect(vigente.textContent).toContain('Falta la ASFI')
    const historial = enDialogo('[data-testid="nota-60"] [data-testid="historial"]')!
    expect(historial.querySelectorAll('li')).toHaveLength(1)
    expect(historial.textContent).toContain('Reasignada por Bruno Gerente de Carla Socia a Ana Quispe el 05/10/2026')
  })

  it('sin notas, lo dice', async () => {
    await montarYAbrir()
    expect(document.body.textContent).toContain('Todavía no hay notas')
  })
})
