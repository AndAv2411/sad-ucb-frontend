import { afterEach, describe, expect, it, vi } from 'vitest'
import { ref } from 'vue'
import { mount, type VueWrapper } from '@vue/test-utils'
import type { EstadoSistema, RegistroSistema } from '@/api/sistema'

/**
 * «Estado del sistema» (V66): cada servicio con su estado en palabras y sus datos, los errores de 24 horas que filtran
 * la lista, el detalle de un error al desplegarlo y el enlace a los registros completos si está configurado.
 */
const estado = ref<EstadoSistema | undefined>()
const registros = ref<{ content: RegistroSistema[]; page: { totalElements: number } } | undefined>()
const filtrosVistos: unknown[] = []
const consulta = <T>(data: T) => ({
  data,
  isPending: ref(false),
  isError: ref(false),
  isFetching: ref(false),
  error: ref(null),
  refetch: vi.fn<() => void>(),
})
vi.mock('@/composables/useSistema', () => ({
  REFRESCO_ESTADO_MS: 30_000,
  useEstadoSistema: () => consulta(estado),
  useRegistrosSistema: (_p: unknown, filtros: { value: unknown }) => {
    filtrosVistos.push(filtros)
    return consulta(registros)
  },
}))

const Vista = (await import('@/views/sistema/EstadoSistemaView.vue')).default

const ESTADO: EstadoSistema = {
  consultadoEn: '2026-10-16T19:00:00Z',
  backend: {
    estado: 'FUNCIONANDO',
    detalle: 'Responde.',
    latenciaMs: null,
    datos: { Versión: '0.0.1-SNAPSHOT', Java: '21.0.12' },
  },
  baseDeDatos: { estado: 'FUNCIONANDO', detalle: 'Responde.', latenciaMs: 3, datos: { 'Última migración': 'V66' } },
  ia: { estado: 'APAGADA', detalle: 'Desactivada en la configuración.', latenciaMs: null, datos: {} },
  errores24h: { BACKEND: 2, FRONTEND: 0, IA: 0 },
  consultasIa24h: 0,
  enlaceRegistros: null,
}

const registro: RegistroSistema = {
  id: 1,
  creadoEn: '2026-10-16T18:00:00Z',
  origen: 'BACKEND',
  nivel: 'ERROR',
  referencia: 'A7F3K2QD',
  mensaje: 'IllegalStateException: se rompió',
  detalle: 'java.lang.IllegalStateException: se rompió\n\tat bo.edu…',
  ruta: 'GET /api/v1/proyectos',
  estadoHttp: 500,
  usuarioId: 4,
  usuarioNombre: 'Ana Quispe',
  navegador: null,
}

let w: VueWrapper | null = null
const montar = () => {
  w = mount(Vista, { attachTo: document.body, global: { directives: { tooltip: {} } } })
  return w
}
afterEach(() => {
  w?.unmount()
  w = null
})

describe('EstadoSistemaView', () => {
  it('cada servicio con su estado en palabras y sus datos', () => {
    estado.value = ESTADO
    registros.value = { content: [registro], page: { totalElements: 1 } }
    const w = montar()
    expect(w.find('[data-testid="servicio-backend"] [data-testid="estado-servicio"]').text()).toBe('Funcionando')
    expect(w.find('[data-testid="servicio-ia"] [data-testid="estado-servicio"]').text()).toBe('Apagada')
    expect(w.find('[data-testid="servicio-baseDeDatos"]').text()).toContain('Última migración')
    expect(w.find('[data-testid="servicio-baseDeDatos"]').text()).toContain('Respondió en 3 ms')
    expect(w.find('[data-testid="enlace-registros"]').exists()).toBe(false)
  })

  it('el número de errores de un origen filtra la lista por ese origen', async () => {
    estado.value = ESTADO
    registros.value = { content: [registro], page: { totalElements: 1 } }
    filtrosVistos.length = 0
    const w = montar()
    await w.find('[data-testid="errores-BACKEND"]').trigger('click')
    const filtros = filtrosVistos[filtrosVistos.length - 1] as { value: { origen: string | null } }
    expect(filtros.value.origen).toBe('BACKEND')
  })

  it('cada error con su referencia; al desplegarlo, la traza', async () => {
    estado.value = ESTADO
    registros.value = { content: [registro], page: { totalElements: 1 } }
    const w = montar()
    expect(w.find('[data-testid="tabla-registros"]').text()).toContain('A7F3K2QD')
    expect(w.find('[data-testid="tabla-registros"]').text()).toContain('Ana Quispe')
    await w.find('[data-testid="desplegar-registro"]').trigger('click')
    expect(w.find('[data-testid="detalle-registro"]').text()).toContain('IllegalStateException')
    expect(w.find('[data-testid="detalle-registro"]').text()).toContain('Respuesta HTTP 500')
  })

  it('sin errores lo dice; con el enlace configurado, lo ofrece', () => {
    estado.value = { ...ESTADO, enlaceRegistros: 'https://console.cloud.google.com/logs' }
    registros.value = { content: [], page: { totalElements: 0 } }
    const w = montar()
    expect(w.text()).toContain('No hay errores registrados')
    expect(w.find('[data-testid="enlace-registros"]').attributes('href')).toBe('https://console.cloud.google.com/logs')
  })
})
