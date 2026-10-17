import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { defineComponent, ref } from 'vue'
import { flushPromises, mount, type VueWrapper } from '@vue/test-utils'
import { createMemoryHistory, createRouter } from 'vue-router'
import { QueryClient, VueQueryPlugin } from '@tanstack/vue-query'
import type { EntradaActividad, FiltrosActividad } from '@/api/actividad'
import type { Page } from '@/types/api'

/**
 * La bitácora del proyecto (V59) en pantalla: la tarjeta «Actividad reciente» de la pantalla del proyecto y la
 * pantalla completa, con los filtros que llegan a la API, los días y las páginas.
 */
const listar = vi.fn<(proyectoId: number, filtros: FiltrosActividad) => Promise<Page<EntradaActividad>>>()
vi.mock('@/api/actividad', () => ({ listarActividad: (id: number, f: FiltrosActividad) => listar(id, f) }))

const consulta = <T>(data: T) => ({ data: ref(data), isPending: ref(false), isError: ref(false), isSuccess: ref(true) })
vi.mock('@/composables/useFases', () => ({
  useIndiceFases: () =>
    consulta([
      { fasePadre: 3, nombreFasePadre: 'Control interno', fases: [{ id: 31, codigo: '3.1', nombre: 'Cuestionarios' }] },
    ]),
}))
vi.mock('@/composables/useProyectos', () => ({
  useProyecto: () => consulta({ id: 5, nombre: 'Auditoría Altiplano' }),
  useMiembros: () => consulta([{ usuarioId: 7, nombre: 'Ana Quispe', rol: 'SENIOR' }]),
}))

const ActividadReciente = (await import('@/components/proyecto/ActividadReciente.vue')).default
const BitacoraProyectoView = (await import('@/views/proyectos/BitacoraProyectoView.vue')).default

const entrada = (id: number, tipo: string, creadoEn: string, extra: Partial<EntradaActividad> = {}): EntradaActividad => ({
  id,
  tipo,
  grupo: 'PREGUNTAS',
  faseId: 31,
  faseCodigo: '3.1',
  faseNombre: 'Cuestionarios',
  usuarioId: 7,
  usuarioNombre: 'Ana Quispe',
  detalle: {},
  reconstruida: false,
  creadoEn,
  ...extra,
})
const pagina = (content: EntradaActividad[], totalPages = 1): Page<EntradaActividad> => ({
  content,
  page: { size: 25, number: 0, totalElements: content.length * totalPages, totalPages },
})

const Vacia = defineComponent({ template: '<div />' })
let w: VueWrapper | null = null
async function montar(componente: unknown, props: Record<string, unknown>) {
  const router = createRouter({
    history: createMemoryHistory(),
    routes: [
      { path: '/', component: Vacia },
      { path: '/proyectos/:id', name: 'proyecto-detalle', component: Vacia },
      { path: '/proyectos/:id/bitacora', name: 'proyecto-bitacora', component: Vacia },
      { path: '/proyectos/:id/fases/:faseId', name: 'fase', component: Vacia },
    ],
  })
  await router.push('/')
  const cliente = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  w = mount(componente as never, {
    props: props as never,
    attachTo: document.body,
    global: { plugins: [router, [VueQueryPlugin, { queryClient: cliente }]] },
  })
  await flushPromises()
  return { w, router }
}

beforeEach(() => {
  document.body.innerHTML = ''
  listar.mockReset()
})
afterEach(() => {
  w?.unmount()
  w = null
})

describe('ActividadReciente', { timeout: 20_000 }, () => {
  it('muestra las últimas, con quién, qué, lo citado y la sub-fase como enlace', async () => {
    listar.mockResolvedValue(
      pagina([
        entrada(2, 'PREGUNTA_RECHAZADA', new Date().toISOString(), {
          usuarioNombre: 'Bruno Gerente',
          detalle: { texto: '¿Se concilian las ventas?', ciclo: 'Ventas', motivo: 'Muy general' },
        }),
        entrada(1, 'FASE_PREPARADA', new Date().toISOString(), { grupo: 'FIRMAS' }),
      ]),
    )
    const { w } = await montar(ActividadReciente, { proyectoId: 5 })
    expect(listar).toHaveBeenCalledWith(5, expect.objectContaining({ page: 0, size: 8 }))
    const lineas = w.findAll('[data-testid="linea-actividad"]')
    expect(lineas).toHaveLength(2)
    expect(lineas[0]!.text()).toContain('Bruno Gerente rechazó una pregunta de Ventas')
    expect(lineas[0]!.find('[data-testid="cita-actividad"]').text()).toBe('¿Se concilian las ventas?')
    expect(lineas[0]!.text()).toContain('Motivo: Muy general')
    expect(lineas[0]!.text()).toContain('hace un momento')
    expect(lineas[0]!.find('a.actividad-fase').attributes('href')).toBe('/proyectos/5/fases/31')
  })

  it('sin actividad, lo dice; y el botón lleva a la bitácora completa', async () => {
    listar.mockResolvedValue(pagina([]))
    const { w, router } = await montar(ActividadReciente, { proyectoId: 5 })
    expect(w.text()).toContain('Todavía no hay actividad')
    await w.find('[data-testid="ver-bitacora"]').trigger('click')
    await flushPromises()
    expect(router.currentRoute.value.fullPath).toBe('/proyectos/5/bitacora')
  })
})

describe('BitacoraProyectoView', { timeout: 20_000 }, () => {
  it('agrupa por día, con la hora y el nombre de la sub-fase, y avisa lo reconstruido', async () => {
    listar.mockResolvedValue(
      pagina([
        entrada(3, 'PREGUNTA_APROBADA', '2026-10-09T15:00:00Z'),
        entrada(2, 'PREGUNTA_ESCRITA', '2026-10-09T13:00:00Z'),
        entrada(1, 'PROYECTO_CREADO', '2026-10-02T13:00:00Z', {
          grupo: 'EQUIPO',
          faseId: null,
          faseCodigo: null,
          faseNombre: null,
          reconstruida: true,
        }),
      ]),
    )
    const { w } = await montar(BitacoraProyectoView, { id: '5' })
    const dias = w.findAll('[data-testid="dia-bitacora"]')
    expect(dias).toHaveLength(2)
    expect(dias[0]!.findAll('[data-testid="linea-actividad"]')).toHaveLength(2)
    expect(dias[0]!.text()).toContain('3.1 · Cuestionarios')
    expect(dias[0]!.text()).toContain('11:00')
    expect(dias[1]!.find('h2').text()).toMatch(/2 de octubre/)
    expect(dias[1]!.find('[data-testid="reconstruida"]').exists()).toBe(true)
    expect(w.find('[data-testid="nota-reconstruida"]').exists()).toBe(true)
    expect(w.text()).toContain('Auditoría Altiplano')
  })

  it('los filtros van a la API y vuelven a la primera página; las páginas se recorren', async () => {
    listar.mockResolvedValue(pagina([entrada(1, 'PREGUNTA_ESCRITA', '2026-10-09T13:00:00Z')], 3))
    const { w } = await montar(BitacoraProyectoView, { id: '5' })
    expect(w.text()).toContain('Página 1 de 3')

    const anteriores = w.findAll('[data-testid="paginas-bitacora"] button').find((b) => b.text().includes('Anteriores'))!
    await anteriores.trigger('click')
    await flushPromises()
    expect(listar).toHaveBeenLastCalledWith(5, expect.objectContaining({ page: 1 }))

    const selects = w.findAllComponents({ name: 'Select' })
    selects[0]!.vm.$emit('update:modelValue', 31)
    selects[2]!.vm.$emit('update:modelValue', 'PREGUNTAS')
    await flushPromises()
    expect(listar).toHaveBeenLastCalledWith(5, expect.objectContaining({ page: 0, faseId: 31, grupo: 'PREGUNTAS' }))

    const fechas = w.findAllComponents({ name: 'DatePicker' })
    fechas[0]!.vm.$emit('update:modelValue', new Date(2026, 9, 8))
    await flushPromises()
    expect(listar).toHaveBeenLastCalledWith(5, expect.objectContaining({ desde: '2026-10-08T00:00:00-04:00' }))
  })

  it('con filtros y sin resultados, lo dice y deja limpiarlos', async () => {
    listar.mockResolvedValue(pagina([]))
    const { w } = await montar(BitacoraProyectoView, { id: '5' })
    w.findAllComponents({ name: 'Select' })[1]!.vm.$emit('update:modelValue', 7)
    await flushPromises()
    expect(w.text()).toContain('Nada coincide con los filtros')
    const limpiar = w.findAll('button').find((b) => b.text() === 'Limpiar filtros')!
    await limpiar.trigger('click')
    await flushPromises()
    expect(listar).toHaveBeenLastCalledWith(5, expect.objectContaining({ usuarioId: null }))
  })
})
