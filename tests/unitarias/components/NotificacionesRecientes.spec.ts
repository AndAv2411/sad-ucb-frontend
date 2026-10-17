import { describe, expect, it, vi } from 'vitest'
import { mount } from '@vue/test-utils'
import { ref } from 'vue'
import type { Notificacion } from '@/api/notificaciones'

/** La vista previa de notificaciones del panel y de la campana: dice quién hizo la acción (V44, 2026-10-02). */
const notificaciones = ref<Notificacion[]>([])

vi.mock('vue-router', () => ({ useRouter: () => ({ push: vi.fn<() => void>() }) }))
vi.mock('@/composables/useNotificaciones', () => ({
  useNotificaciones: () => ({ data: ref({ content: notificaciones.value }) }),
  useAbrirNotificacion: () => ({
    abrir: vi.fn<() => void>(),
    invitacionDe: () => null,
    invitacionAbierta: ref(null),
  }),
}))
vi.mock('@/composables/useProyectos', () => ({
  useNombresDeProyecto: () => ref(new Map([[7, 'Auditoría Industrias Altiplano']])),
}))

const NotificacionesRecientes = (await import('@/components/NotificacionesRecientes.vue')).default

function notificacion(p: Partial<Notificacion> = {}): Notificacion {
  return {
    id: 1,
    mensaje: 'La fase 4.3 - Evaluación de riesgos fue revisada y espera tu aprobación.',
    leido: false,
    proyectoId: 7,
    faseId: 30,
    creadoEn: '2026-10-02T10:15:00-04:00',
    actorId: 12,
    actorNombre: 'María Fernanda Quisbert',
    ...p,
  }
}

function montar() {
  return mount(NotificacionesRecientes, {
    props: { totalNoLeidas: 2 },
    global: { stubs: { DialogoInvitacion: true } },
  })
}

describe('NotificacionesRecientes', () => {
  it('dice quién hizo la acción, junto a la fecha', () => {
    notificaciones.value = [notificacion()]
    const w = montar()
    expect(w.find('[data-testid="autor"]').text()).toContain('María Fernanda Quisbert')
    expect(w.text()).toContain('Auditoría Industrias Altiplano')
  })

  /** Las anteriores al 2026-10-02 no traen autor: se muestran como siempre. */
  it('sin autor, solo la fecha', () => {
    notificaciones.value = [notificacion({ actorId: null, actorNombre: null })]
    const w = montar()
    expect(w.find('[data-testid="autor"]').exists()).toBe(false)
    expect(w.text()).toContain('espera tu aprobación')
  })
})
