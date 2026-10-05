import { describe, expect, it, vi } from 'vitest'
import { ref, toValue, type MaybeRefOrGetter } from 'vue'
import { flushPromises, mount } from '@vue/test-utils'
import PrimeVue from 'primevue/config'
import type { PoblacionPaginada, VistaPoblacion } from '@/api/muestreo'

/**
 * Moverse por la población (2026-10-02, pedido del autor): ir a un número de registro, ver solo las partidas
 * específicas. La búsqueda y el orden los hace el servidor; acá se prueba qué le pide la pantalla.
 */
const poblacion = ref<PoblacionPaginada | null>(null)
let vista: MaybeRefOrGetter<VistaPoblacion> = () => ({ page: 0, size: 20 })

const consulta = (data: unknown) => ({
  data: ref(data),
  isPending: ref(false),
  isError: ref(false),
  isFetching: ref(false),
  error: ref(null),
  refetch: vi.fn<() => void>(),
})

vi.mock('@/composables/useMuestreo', () => ({
  usePoblacion: (_id: unknown, v: MaybeRefOrGetter<VistaPoblacion>) => {
    vista = v
    return { ...consulta(null), data: poblacion }
  },
  useObservaciones: () => consulta(null),
  useVistaPreviaPoblacion: () => ({ mutateAsync: vi.fn<() => Promise<unknown>>(), isPending: ref(false) }),
  useImportarPoblacion: () => ({ mutateAsync: vi.fn<() => Promise<unknown>>(), isPending: ref(false) }),
  useGuardarPartidasEspecificas: () => ({ mutateAsync: vi.fn<() => Promise<unknown>>(), isPending: ref(false) }),
}))

const MuestreoPoblacion = (await import('@/components/fase/MuestreoPoblacion.vue')).default
const CampoNumero = (await import('@/components/CampoNumero.vue')).default
const EditorFiltrosPoblacion = (await import('@/components/fase/EditorFiltrosPoblacion.vue')).default
const DataTable = (await import('primevue/datatable')).default

function cien(): PoblacionPaginada {
  return {
    elementos: [
      { id: 1, posicion: 1, numeroFila: 2, codigo: 'C001', cliente: 'Cliente 1', saldo: 100, seleccionado: false, datos: null },
    ],
    pagina: 0,
    totalPaginas: 5,
    totalElementos: 100,
    poblacionNombre: 'clientes',
    totalRegistrosPoblacion: 100,
    totalMontoPoblacion: 5050,
    columnas: null,
    etiquetas: null,
    partidasEspecificas: 3,
    columnasNumericas: null,
  }
}

async function montar() {
  poblacion.value = cien()
  const w = mount(MuestreoPoblacion, { props: { faseId: 1, muestreoId: 7 }, global: { plugins: [PrimeVue] } })
  await flushPromises()
  return w
}

async function irA(w: Awaited<ReturnType<typeof montar>>, registro: number) {
  w.findComponent(CampoNumero).vm.$emit('update:modelValue', registro)
  await w.find('form').trigger('submit')
  await flushPromises()
}

describe('MuestreoPoblacion · moverse por la población', () => {
  /** El n.º de registro va de 1 a N sin huecos: la página sale de una cuenta, y se ve en su contexto. */
  it('«Ir» salta a la página del registro', async () => {
    const w = await montar()
    await irA(w, 45)
    expect(toValue(vista).page).toBe(2)
    expect(w.find('[data-testid="error-ir"]').exists()).toBe(false)
  })

  it('un número fuera de la población no salta y dice el rango', async () => {
    const w = await montar()
    await irA(w, 101)
    expect(toValue(vista).page).toBe(0)
    expect(w.find('[data-testid="error-ir"]').text()).toContain('del registro 1 al 100')
  })

  it('«Solo partidas específicas» pide el filtro al servidor, desde la primera página, con el conteo', async () => {
    const w = await montar()
    await irA(w, 45)
    const boton = w.find('[data-testid="solo-partidas"]')
    expect(boton.text()).toContain('3')

    await boton.trigger('click')
    await flushPromises()
    expect(toValue(vista)).toMatchObject({ soloPartidas: true, page: 0 })
    expect(boton.attributes('aria-pressed')).toBe('true')
  })

  /** El orden lo da el clic en el encabezado (B6): pide esa columna al servidor, desde la primera página. */
  it('ordenar por un encabezado pide esa columna, y se ve en una etiqueta', async () => {
    const w = await montar()
    await irA(w, 45)
    w.findComponent(DataTable).vm.$emit('sort', { sortField: 'saldo', sortOrder: -1 })
    await flushPromises()
    expect(toValue(vista)).toMatchObject({ ordenarPor: 'saldo', direccion: 'DESC', page: 0 })
    expect(w.find('[data-testid="chip-orden"]').text()).toContain('Saldo, de mayor a menor')

    // El tercer clic (`removable-sort`) vuelve al número de registro.
    w.findComponent(DataTable).vm.$emit('sort', { sortField: null, sortOrder: null })
    await flushPromises()
    expect(toValue(vista).ordenarPor).toBeNull()
  })

  it('los filtros del editor se piden al servidor y se quitan desde su etiqueta', async () => {
    const w = await montar()
    await w.find('[data-testid="abrir-filtros"]').trigger('click')
    w.findComponent(EditorFiltrosPoblacion).vm.$emit('aplicar', [
      { columna: 'saldo', modo: 'MAYOR_O_IGUAL', valor: '1000' },
      { columna: 'codigo', modo: 'CONTIENE', valor: 'c0' },
    ])
    await flushPromises()
    expect(toValue(vista).filtros).toHaveLength(2)
    expect(w.findComponent(EditorFiltrosPoblacion).exists()).toBe(false)

    const etiquetas = w.findAll('[data-testid="chip-filtro"]')
    expect(etiquetas.map((e) => e.text())).toEqual(['Saldo ≥ 1.000', 'Código contiene «c0»'])
    await etiquetas[0]!.find('button').trigger('click')
    await flushPromises()
    expect(toValue(vista).filtros).toEqual([{ columna: 'codigo', modo: 'CONTIENE', valor: 'c0' }])
  })
})
