import { describe, expect, it, vi, beforeEach } from 'vitest'
import { ref } from 'vue'
import { createPinia, setActivePinia } from 'pinia'
import { mount } from '@vue/test-utils'
import { useAuthStore } from '@/stores/auth'
import type { Evidencia } from '@/api/evidencias'
import type { UsuarioActual } from '@/api/auth'

/**
 * Solo quien subió un archivo ve el botón de borrarlo (pedido del usuario, 2026-09-22).
 *
 * Antes el botón se mostraba igual para todos los miembros del proyecto, y el backend recién
 * rechazaba con 403 al pulsarlo. Mostrar un botón para después rechazarlo es peor que no
 * mostrarlo, así que la comprobación (`esAutorDeEvidencia`, `lib/evidencias.ts`) vive en la
 * pantalla — este test prueba el mount real, no solo la función pura.
 */
const evidenciasActuales = ref<Evidencia[]>([])

vi.mock('@/composables/useEvidencias', () => ({
  useEvidencias: () => ({
    data: evidenciasActuales,
    isPending: ref(false),
    isError: ref(false),
  }),
  useSubirEvidencia: () => ({ mutateAsync: vi.fn<() => Promise<void>>(), isPending: ref(false) }),
  useBorrarEvidencia: () => ({ mutateAsync: vi.fn<() => Promise<void>>(), isPending: ref(false) }),
  useNuevaVersionEvidencia: () => ({ mutateAsync: vi.fn<() => Promise<void>>(), isPending: ref(false) }),
  useVersionesEvidencia: () => ({ data: ref([]), isPending: ref(false) }),
}))

vi.mock('@/composables/useProyectos', () => ({
  useMiembros: () => ({ data: ref([]) }),
}))

const SubidaEvidencias = (await import('@/components/fase/SubidaEvidencias.vue')).default

function evidencia(id: number, subidoPor: number): Evidencia {
  return {
    id,
    proyectoId: 1,
    faseId: 1,
    cicloId: null,
    contexto: 'OTRO',
    nombreArchivo: `archivo-${id}.pdf`,
    descripcion: null,
    tipoMime: 'application/pdf',
    tamanoBytes: 100,
    subidoPor,
    subidoEn: '2026-09-22T10:00:00Z',
    version: 1,
    anteriorId: null,
    reemplazadaEn: null,
  }
}

function sesion(id: number) {
  useAuthStore().usuario = {
    id,
    nombre: 'Quien sea',
    email: 'x@ucb.edu.bo',
    rolSistema: 'USUARIO',
    activo: true,
    passwordTemporal: false,
    tienePassword: true,
    vinculadoConGoogle: false,
  } satisfies UsuarioActual
}

function montar() {
  return mount(SubidaEvidencias, {
    props: { proyectoId: 1, faseId: 1, contexto: 'OTRO', titulo: 'Documentos' },
  })
}

beforeEach(() => {
  setActivePinia(createPinia())
})

describe('SubidaEvidencias · borrar solo lo propio', () => {
  it('muestra el botón de borrar en el archivo que subí', () => {
    sesion(1)
    evidenciasActuales.value = [evidencia(10, 1)]

    const w = montar()

    expect(w.find('[aria-label="Eliminar"]').exists()).toBe(true)
  })

  it('no muestra el botón de borrar en el archivo de otro', () => {
    sesion(1)
    evidenciasActuales.value = [evidencia(10, 2)]

    const w = montar()

    expect(w.find('[aria-label="Eliminar"]').exists()).toBe(false)
  })

  it('con archivos de los dos, borra solo el que es mío', () => {
    sesion(1)
    evidenciasActuales.value = [evidencia(10, 1), evidencia(11, 2)]

    const w = montar()

    expect(w.findAll('[aria-label="Eliminar"]')).toHaveLength(1)
  })

  // Mientras el perfil todavía no cargó (`auth.usuario` en null), no se sabe quién sos: no se es
  // autor de nada, así que ningún botón aparece todavía.
  it('sin sesión cargada, no muestra ningún botón de borrar', () => {
    evidenciasActuales.value = [evidencia(10, 1)]

    const w = montar()

    expect(w.find('[aria-label="Eliminar"]').exists()).toBe(false)
  })
})

/**
 * Versiones (pedido de auditoría, 2026-09-30): cualquier miembro sube una versión nueva, aunque el
 * archivo sea de otro, y la etiqueta «vN» abre el historial. Borrar sigue siendo solo de quien subió.
 */
describe('SubidaEvidencias · versiones', () => {
  it('ofrece subir una versión nueva también del archivo de otro', () => {
    sesion(1)
    evidenciasActuales.value = [evidencia(10, 2)]
    const w = montar()
    expect(w.find('[data-testid="nueva-version"]').exists()).toBe(true)
    expect(w.find('[aria-label="Eliminar"]').exists()).toBe(false)
  })

  it('marca la versión cuando hay más de una, y no cuando es la original', () => {
    sesion(1)
    evidenciasActuales.value = [{ ...evidencia(10, 1), version: 3, anteriorId: 9 }, evidencia(11, 1)]
    const w = montar()
    const etiquetas = w.findAll('[data-testid="version-archivo"]')
    expect(etiquetas).toHaveLength(1)
    expect(etiquetas[0]!.text()).toBe('v3')
  })

  it('con la fase bloqueada no ofrece versiones nuevas', () => {
    sesion(1)
    evidenciasActuales.value = [evidencia(10, 1)]
    const w = mount(SubidaEvidencias, {
      props: { proyectoId: 1, faseId: 1, contexto: 'OTRO', titulo: 'Documentos', bloqueado: true },
    })
    expect(w.find('[data-testid="nueva-version"]').exists()).toBe(false)
  })

  /**
   * El aviso dice el motivo que le pasa la pantalla (2026-10-13). Sin motivo —el administrador que solo mira, a quien
   * se lo explica el encabezado— no hay aviso, aunque siga bloqueado.
   */
  it('con la fase bloqueada muestra el motivo que recibe, y sin motivo no muestra aviso', () => {
    sesion(1)
    evidenciasActuales.value = [evidencia(10, 1)]
    const base = { proyectoId: 1, faseId: 1, contexto: 'OTRO' as const, titulo: 'Documentos', bloqueado: true }
    const conMotivo = mount(SubidaEvidencias, { props: { ...base, avisoBloqueo: 'La sub-fase está revisada: no se pueden agregar, reemplazar ni eliminar archivos.' } })
    expect(conMotivo.find('[data-testid="aviso-bloqueo"]').text()).toContain('está revisada')

    const sinMotivo = mount(SubidaEvidencias, { props: { ...base, avisoBloqueo: null } })
    expect(sinMotivo.find('[data-testid="aviso-bloqueo"]').exists()).toBe(false)
    expect(sinMotivo.find('[data-testid="nueva-version"]').exists()).toBe(false)
  })
})
