import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { nextTick, ref } from 'vue'
import { flushPromises, mount, type VueWrapper } from '@vue/test-utils'
import type { BancoPregunta } from '@/api/bancoPreguntas'
import type { PreguntaCuestionario } from '@/api/preguntasCuestionario'

/**
 * El popup «Agregar desde el banco» de la 3.1 (V57, V58). Lo que se fija: el destino (un ciclo o «Sin ciclo») es
 * obligatorio y viene elegido si se abre desde un ciclo; las categorías del banco no se adivinan por el ciclo; lo que el
 * destino ya tiene no se marca, y cambia con el destino; y se manda el destino con las marcadas.
 */
const banco = ref<BancoPregunta[]>([])
const agregar = vi.fn<(body: { cicloId: number | null; preguntaIds: number[] }) => Promise<unknown>>()

vi.mock('@/composables/useBancoPreguntas', () => ({
  useBancoPreguntas: () => ({ data: banco, isPending: ref(false), isError: ref(false) }),
}))
vi.mock('@/composables/usePreguntasCuestionario', () => ({
  useAgregarDesdeBanco: () => ({ mutateAsync: agregar, isPending: ref(false) }),
}))
vi.mock('@/lib/toast', () => ({ toastExito: vi.fn<() => void>(), toastInfo: vi.fn<() => void>() }))

const AgregarDesdeBanco = (await import('@/components/fase/AgregarDesdeBanco.vue')).default

const delBanco = (id: number, categoria: string, texto: string): BancoPregunta => ({
  id,
  categoria,
  texto,
  creadoEn: '2026-10-08T12:00:00Z',
  version: 'v1',
})

const enLa31 = (texto: string, cicloId: number | null) =>
  ({ id: 900, texto, cicloId, estado: 'PENDIENTE', bancoPreguntaId: null }) as unknown as PreguntaCuestionario

const CICLOS = [
  { id: 3, nombre: 'Ventas' },
  { id: 4, nombre: 'Compras' },
]

let montado: VueWrapper | null = null
async function abrir(destinoInicial?: number | null, preguntas: PreguntaCuestionario[] = []) {
  const w: VueWrapper = mount(AgregarDesdeBanco, {
    props: {
      faseId: 5,
      ciclos: CICLOS,
      preguntas,
      destinoInicial,
      visible: false,
      'onUpdate:visible': (v: boolean) => w.setProps({ visible: v }),
    },
    attachTo: document.body,
  })
  montado = w
  await w.setProps({ visible: true })
  await flushPromises()
  await nextTick()
  return w
}
afterEach(() => {
  montado?.unmount()
  montado = null
})

const $ = (sel: string) => document.body.querySelector(sel)
const $$ = (sel: string) => [...document.body.querySelectorAll(sel)]
const destino = (w: VueWrapper) => w.findComponent({ name: 'Select' }).props('modelValue')

beforeEach(() => {
  document.body.innerHTML = ''
  banco.value = [
    delBanco(1, 'Ventas y cuentas por cobrar', 'Los procesos críticos de la empresa están identificados.'),
    delBanco(2, 'Ventas y cuentas por cobrar', 'Las autorizaciones dejan evidencia.'),
    delBanco(3, 'Generales', 'Las compras siguen un flujo definido.'),
  ]
  agregar.mockReset().mockResolvedValue({ creadas: [{}], omitidas: 0 })
})

describe('AgregarDesdeBanco', { timeout: 20_000 }, () => {
  it('desde un ciclo, viene elegido; se ven todas las categorías, separadas', async () => {
    const w = await abrir(3)
    expect(destino(w)).toBe(3)
    expect($$('[data-testid="pregunta-banco"]')).toHaveLength(3)
    expect($('[data-testid="dialogo-desde-banco"]')?.textContent).toContain('Generales')
  })

  it('desde el aviso de arriba, el destino es obligatorio', async () => {
    const w = await abrir(undefined)
    expect(destino(w)).toBeNull()
    ;($('#banco-todas') as HTMLInputElement).click()
    await flushPromises()
    ;($('[data-testid="confirmar-desde-banco"]') as HTMLButtonElement).click()
    await flushPromises()
    expect(agregar).not.toHaveBeenCalled()
    expect($('[data-testid="dialogo-desde-banco"]')?.textContent).toContain('Elige a qué ciclo van')
  })

  it('lo que el destino ya tiene no se marca, y depende del destino', async () => {
    const w = await abrir(3, [enLa31('las autorizaciones dejan evidencia', 3), enLa31('¿Compras con flujo?', 4)])
    expect($$('[data-testid="ya-esta"]').map((e) => e.textContent?.trim())).toEqual(['Ya está en «Ventas».'])
    // Sin ciclo no la tiene: se puede marcar.
    await w.findComponent({ name: 'Select' }).vm.$emit('update:modelValue', 'sin-ciclo')
    await flushPromises()
    expect($$('[data-testid="ya-esta"]')).toHaveLength(0)
  })

  it('manda el ciclo elegido, o null para «Sin ciclo»', async () => {
    const w = await abrir(null, [enLa31('Las autorizaciones dejan evidencia.', null)])
    expect(destino(w)).toBe('sin-ciclo')
    ;($('#banco-todas') as HTMLInputElement).click()
    await flushPromises()
    ;($('[data-testid="confirmar-desde-banco"]') as HTMLButtonElement).click()
    await flushPromises()
    expect(agregar).toHaveBeenCalledWith({ cicloId: null, preguntaIds: [1, 3] })
  })

  it('con el banco vacío lo dice', async () => {
    banco.value = []
    await abrir(3)
    expect($('[data-testid="dialogo-desde-banco"]')?.textContent).toContain('El banco todavía no tiene preguntas')
  })
})
